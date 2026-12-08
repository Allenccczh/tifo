import { ForbiddenException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ChatReminder, Message, Prisma } from '@prisma/client';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import { PrismaService } from '../../prisma/prisma.service';
import { WechatService } from '../auth/wechat.service';
import { ChatGateway } from './chat.gateway';

const FOREGROUND_VALID_MS = 75_000;
const SEND_TIMEOUT_MS = 10_000;
const claimLifetime = 30_000;
const clearQueue = { firstMessageId: null, dueAt: null };
const clearClaim = { sendingMessageId: null, sendingAt: null };
const wechatTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit',
});

type Mode = 'trial' | 'formal';
type Outcome = 'sent' | 'rejected' | 'failed' | 'unconfirmed';
type Decision = { attemptId: string; decision: 'accept' | 'reject'; remembered?: boolean; code?: string };
type Presence = { deviceId: string; sequence: number; foreground: boolean };
type Claim = {
  openid: string;
  message: Pick<Message, 'id' | 'conversationId' | 'createdAt' | 'recipientRole'>;
};

@Injectable()
export class ChatReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ChatReminderService.name);
  private readonly templateId: string;
  private readonly mode?: Mode;
  private timer?: ReturnType<typeof setInterval>;
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
    private readonly wechat: WechatService,
    private readonly token: WechatAccessTokenService,
    private readonly gateway: ChatGateway,
  ) {
    this.templateId = config.get<string>('CHAT_REMINDER_TEMPLATE_ID', '').trim();
    const mode = config.get<string>('CHAT_REMINDER_MODE');
    if (!/^[\w-]{1,64}$/.test(this.templateId)) return;
    if (token.enabled && (mode === 'formal' || mode === 'trial')) this.mode = mode;
  }

  get enabled() {
    return !!this.mode;
  }

  onModuleInit() {
    if (this.enabled) this.timer = setInterval(() => void this.processPending(), 500);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private canUseOpenid(openid: string) {
    return Boolean(openid && !openid.startsWith('phone_'));
  }

  private key(userId: number) {
    return { userId_templateId: { userId, templateId: this.templateId } };
  }

  // Serialize presence changes, chat inserts, and delivery claims for the recipient.
  private async lockAccount(tx: Prisma.TransactionClient, userId: number) {
    const rows = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM \`user\` WHERE id = ${userId} FOR UPDATE`;
    return rows.length > 0;
  }

  private async shouldNotify(tx: Prisma.TransactionClient, userId: number, receivedAt: Date): Promise<boolean> {
    const devices = await tx.chatReminderDevice.findMany({
      where: { userId }, select: { backgroundAt: true, lastReportedAt: true },
    });
    if (devices.length && devices.every((device) => device.backgroundAt !== null)) return true;
    const foregroundCutoff = new Date(receivedAt.getTime() - FOREGROUND_VALID_MS);
    if (devices.some((device) => device.backgroundAt === null
      && (!device.lastReportedAt || device.lastReportedAt > foregroundCutoff))) return false;
    return !this.gateway.hasActiveConnection(userId);
  }

  async status(userId: number) {
    if (!this.enabled) return { mode: 'off' as const };
    const user = await this.prisma.user.findUnique({
      where: { id: userId }, select: { openid: true, isActive: true },
    });
    if (!user?.isActive || !this.canUseOpenid(user.openid)) return { mode: 'off' as const };
    const record = await this.prisma.chatReminder.findUnique({ where: this.key(userId) });
    const sending = this.sending(record);
    const available = !!record?.grantedAt && !record.sendingAt;
    return {
      mode: 'wechat' as const,
      templateId: this.templateId,
      prompted: !!record?.promptedAt,
      available,
      sending,
      outcome: record?.sendingAt && !sending ? 'unconfirmed' : record?.lastOutcome,
    };
  }

  private sending(record: ChatReminder | null) {
    return !!record?.sendingAt && Date.now() - record.sendingAt.getTime() < claimLifetime;
  }

  async recordDecision(userId: number, input: Decision, supportsAgent = false) {
    if (!this.enabled) throw new ForbiddenException('微信订阅提醒尚未开放');
    const attempt = { userId, templateId: this.templateId, attemptId: input.attemptId };
    const attemptKey = { userId_templateId_attemptId: attempt };
    if (await this.prisma.chatReminderDecision.findUnique({ where: attemptKey })) return this.status(userId);
    const openid = await this.verifyWechat(input.code);

    await this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      const user = await tx.user.findUnique({
        where: { id: userId }, select: { openid: true, isActive: true },
      });
      if (!user?.isActive || !openid || user.openid !== openid) {
        throw new ForbiddenException('请使用绑定此账号的微信订阅');
      }
      if (await tx.chatReminderDecision.findUnique({ where: attemptKey })) return;

      const where = this.key(userId);
      const record = await tx.chatReminder.findUnique({ where });
      const now = new Date();
      const promptedAt = record?.promptedAt ?? (input.remembered ? null : now);
      const canGrant = input.decision === 'accept' && !this.sending(record)
        && (!record?.grantedAt || !!record.sendingAt);
      const grant = canGrant ? { grantedAt: now, supportsAgent, lastOutcome: null, ...clearClaim, ...clearQueue } : {};
      const decline = input.decision === 'reject' && !record?.grantedAt && !record?.sendingAt;
      await tx.chatReminder.upsert({
        where,
        create: { ...where.userId_templateId, promptedAt, ...grant },
        update: { promptedAt, ...grant, ...(decline && { lastOutcome: null }) },
      });
      await tx.chatReminderDecision.create({ data: { ...attempt, decision: input.decision, createdAt: now } });
    });
    return this.status(userId);
  }

  private async verifyWechat(code?: string) {
    if (!code) throw new ForbiddenException('请先验证微信身份');
    return (await this.wechat.code2session(code)).openid;
  }

  async reportPresence(userId: number, input: Presence, renewable: boolean) {
    if (!this.enabled) return;
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.lockAccount(tx, userId))) return;
      const key = { userId, deviceId: input.deviceId };
      const where = { userId_deviceId: key };
      const device = await tx.chatReminderDevice.findUnique({ where });
      if (device && device.sequence >= input.sequence) return;
      const now = new Date();
      const state = { sequence: input.sequence, lastReportedAt: renewable ? now : null, backgroundAt: input.foreground ? null : now };
      await tx.chatReminderDevice.upsert({
        where, create: { ...key, ...state }, update: state,
      });
    });
  }

  async cancel(userId: number) {
    if (!this.enabled) return;
    await this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      await tx.chatReminder.updateMany({
        where: this.key(userId).userId_templateId,
        data: { grantedAt: null, ...clearQueue },
      });
    });
  }

  async saveMessage(data: Prisma.MessageUncheckedCreateInput, transaction?: Prisma.TransactionClient) {
    if (!data.recipientRole || !this.enabled) return (transaction ?? this.prisma).message.create({ data });
    const save = async (tx: Prisma.TransactionClient) => {
      await this.lockAccount(tx, data.recipientId);
      const message = await tx.message.create({ data });
      const where = this.key(data.recipientId);
      const reminder = await tx.chatReminder.findUnique({ where });
      const agentMessage = data.senderRole === 'agent' || data.recipientRole === 'agent';
      if (reminder?.grantedAt && (!agentMessage || reminder.supportsAgent) && !reminder.sendingAt && !reminder.dueAt
        && await this.shouldNotify(tx, data.recipientId, message.createdAt)) {
        await tx.chatReminder.update({
          where,
          data: { firstMessageId: message.id, dueAt: message.createdAt },
        });
      }
      return message;
    };
    return transaction ? save(transaction) : this.prisma.$transaction(save);
  }

  private async claim(userId: number): Promise<Claim | undefined> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.lockAccount(tx, userId))) return;
      const where = this.key(userId);
      const record = await tx.chatReminder.findUnique({
        where, include: { user: { select: { openid: true, isActive: true } } },
      });
      const now = new Date();
      if (!record?.dueAt || record.dueAt > now || record.sendingAt) return;
      if (!record.grantedAt || !record.firstMessageId || !record.user.isActive
        || !this.canUseOpenid(record.user.openid)) {
        await tx.chatReminder.update({ where, data: clearQueue });
        return;
      }
      const message = await tx.message.findFirst({
        where: {
          id: record.firstMessageId, recipientId: userId, recipientRole: { not: null },
          ...(!record.supportsAgent && { AND: [{ senderRole: { not: 'agent' } }, { recipientRole: { not: 'agent' } }] }),
        },
        select: { id: true, conversationId: true, createdAt: true, recipientRole: true },
      });
      if (!message) {
        await tx.chatReminder.update({ where, data: clearQueue });
        return;
      }
      await tx.chatReminder.update({
        where, data: { ...clearQueue, sendingMessageId: message.id, sendingAt: now },
      });
      return { openid: record.user.openid, message };
    });
  }

  private async processPending() {
    if (this.processing) return;
    this.processing = true;
    try {
      const due = await this.prisma.chatReminder.findMany({
        where: {
          templateId: this.templateId, dueAt: { lte: new Date() },
        },
        select: { userId: true }, orderBy: { dueAt: 'asc' }, take: 20,
      });
      if (!due.length) return;
      const token = await this.token.getAccessToken();
      await Promise.allSettled(due.map(async ({ userId }) => {
        try {
          const claim = await this.claim(userId);
          if (!claim) return;
          const outcome = await this.send(token, claim);
          const { id } = claim.message;
          await this.prisma.chatReminder.updateMany({
            where: { ...this.key(userId).userId_templateId, sendingMessageId: id },
            data: {
              ...clearClaim, lastOutcome: outcome,
              ...(outcome !== 'failed' && { grantedAt: null }),
              ...(outcome === 'sent' && { lastSentMessageId: id }),
            },
          });
        } catch {
          this.logger.warn('Could not process a private chat reminder');
        }
      }));
    } catch {
      this.logger.warn('Could not poll private chat reminders');
    } finally {
      this.processing = false;
    }
  }

  private async send(token: string, { openid, message }: Claim): Promise<Outcome> {
    try {
      const response = await fetch(`https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        body: JSON.stringify({
          touser: openid,
          template_id: this.templateId,
          miniprogram_state: this.mode,
          page: `pages/chat/list/list?reminder=${encodeURIComponent(message.conversationId)}&role=${message.recipientRole}`,
          data: { phrase4: { value: '私聊消息' }, time3: { value: wechatTime.format(message.createdAt) } },
        }),
      });
      const result = await response.json() as { errcode?: number };
      if (result.errcode === 0) return 'sent';
      if (result.errcode === 43101) return 'rejected';
      if (typeof result.errcode === 'number') {
        this.logger.warn(`WeChat rejected a private chat reminder with code ${result.errcode}`);
        return 'failed';
      }
    } catch {
      this.logger.warn('WeChat private chat reminder delivery could not be confirmed');
    }
    return 'unconfirmed';
  }
}
