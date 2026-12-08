import { ConflictException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Prisma, TeamMatchPublication } from '@prisma/client';
import { PUBLIC_PROFILE_WHERE } from '../../common/utils/profile-visibility';
import { PrismaService } from '../../prisma/prisma.service';
import { upcomingMatch } from './match-reminder-publication';
import { TeamMatchReminderWechat } from './team-match-reminder-wechat.service';

export type MatchReminderDecision = {
  teamId: number;
  templateId: string;
  attemptId: string;
  decision: 'accept' | 'reject';
  code: string;
};

const clearClaim = { sendingAt: null, sendingMatchId: null };
const claimTimeout = 60_000;
const batchSize = 20;

@Injectable()
export class TeamMatchReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TeamMatchReminderService.name);
  private running = false;
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly prisma: PrismaService, private readonly wechat: TeamMatchReminderWechat) {}

  onModuleInit() {
    if (this.wechat.settings.mode) this.timer = setInterval(() => void this.processQueue(), 1500);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private key(userId: number) {
    return { userId, templateId: this.wechat.settings.templateId };
  }

  private async findOpenid(tx: Prisma.TransactionClient, userId: number) {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { isActive: true, openid: true } });
    return user?.isActive && this.wechat.canSubscribe(user.openid) ? user.openid : undefined;
  }

  private async requireOpenid(userId: number) {
    const openid = await this.findOpenid(this.prisma, userId);
    if (!openid) throw new ForbiddenException('当前账号暂不能订阅新活动提醒');
    return openid;
  }

  private async lockUser(tx: Prisma.TransactionClient, userId: number) {
    await tx.$queryRaw`SELECT id FROM \`user\` WHERE id = ${userId} FOR UPDATE`;
  }

  private async findTeam(tx: Prisma.TransactionClient, id: number) {
    return tx.teamProfile.findFirst({ where: { id, ...PUBLIC_PROFILE_WHERE }, select: { id: true, teamName: true } });
  }

  async status(userId: number) {
    const openid = await this.findOpenid(this.prisma, userId);
    if (!openid) return { enabled: false as const };
    const key = this.key(userId);
    const entry = await this.prisma.teamMatchReminder.findUnique({ where: { userId_templateId: key } });
    const row = entry?.recipientOpenid === openid ? entry : null;
    return {
      enabled: true as const,
      templateId: key.templateId,
      available: Boolean(row?.availableSince && !row.sendingAt),
      sending: Boolean(row?.sendingAt),
      teamId: row?.teamId ?? null,
      teamName: row ? (await this.findTeam(this.prisma, row.teamId))?.teamName ?? null : null,
      lastOutcome: row?.lastOutcome ?? null,
    };
  }

  async recordDecision(userId: number, input: MatchReminderDecision) {
    const openid = await this.requireOpenid(userId);
    const key = this.key(userId);
    if (key.templateId !== input.templateId) throw new ForbiddenException('订阅模板已更新，请重试');
    const attempt = { ...key, attemptId: input.attemptId };
    const attemptWhere = { userId_templateId_attemptId: attempt };
    if (await this.prisma.teamMatchReminderDecision.findUnique({ where: attemptWhere })) return this.status(userId);
    await this.wechat.verifyIdentity(openid, input.code);

    await this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      if (await this.findOpenid(tx, userId) !== openid) throw new ForbiddenException('订阅身份已变更');
      if (await tx.teamMatchReminderDecision.findUnique({ where: attemptWhere })) return;
      if (!await this.findTeam(tx, input.teamId)) throw new NotFoundException('未找到球队');
      const where = { userId_templateId: key };
      const row = await tx.teamMatchReminder.findUnique({ where });
      const grant = input.decision === 'accept' && !row?.sendingAt && (!row?.availableSince || row.recipientOpenid !== openid);
      const data = grant ? {
        teamId: input.teamId, recipientOpenid: openid, availableSince: new Date(), lastOutcome: null,
      } : { teamId: input.teamId };
      await tx.teamMatchReminder.upsert({
        where, create: { ...key, ...data }, update: grant ? data : {},
      });
      await tx.teamMatchReminderDecision.create({ data: { ...attempt, teamId: input.teamId, decision: input.decision } });
    });
    return this.status(userId);
  }

  async changeTeam(userId: number, teamId: number) {
    const openid = await this.requireOpenid(userId);
    await this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      if (await this.findOpenid(tx, userId) !== openid) throw new ForbiddenException('订阅身份已变更');
      if (!await this.findTeam(tx, teamId)) throw new NotFoundException('未找到球队');
      const where = { userId_templateId: this.key(userId) };
      const row = await tx.teamMatchReminder.findUnique({ where });
      if (!row?.availableSince || row.recipientOpenid !== openid || row.sendingAt) {
        throw new ConflictException('没有可转移的提醒，请重新订阅');
      }
      if (row.teamId !== teamId) {
        await tx.teamMatchReminder.update({ where, data: { teamId, availableSince: new Date() } });
      }
    });
    return this.status(userId);
  }

  async cancel(userId: number, teamId: number) {
    const openid = await this.requireOpenid(userId);
    await this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      await tx.teamMatchReminder.updateMany({
        where: { ...this.key(userId), teamId, recipientOpenid: openid, sendingAt: null },
        data: { availableSince: null, lastOutcome: null },
      });
    });
    return this.status(userId);
  }

  private async settle(userId: number, matchId: number, status: string) {
    const key = this.key(userId);
    await this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      const result = await tx.teamMatchReminderDelivery.updateMany({
        where: { ...key, matchId, status: 'sending' },
        data: { status, completedAt: new Date() },
      });
      if (!result.count) return;
      await tx.teamMatchReminder.updateMany({
        where: { ...key, sendingMatchId: matchId },
        data: { ...clearClaim, lastOutcome: status === 'skipped' ? null : status,
          ...(!['failed', 'skipped'].includes(status) && { availableSince: null }) },
      });
    }, { isolationLevel: 'ReadCommitted' });
  }

  private async deliver(publication: TeamMatchPublication, userId: number, teams: number[], token: string) {
    const { matchId, publishedAt } = publication;
    const key = this.key(userId);
    const deliveryKey = { ...key, matchId };
    const claim = await this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      const where = { userId_templateId: key };
      const row = await tx.teamMatchReminder.findUnique({ where });
      if (!row?.availableSince || row.availableSince >= publishedAt || row.sendingAt || !teams.includes(row.teamId)) return;
      if (await tx.teamMatchReminderDelivery.findUnique({ where: { userId_templateId_matchId: deliveryKey } })) return;
      const [match, team, openid] = await Promise.all([
        tx.match.findUnique({ where: { id: matchId } }),
        this.findTeam(tx, row.teamId),
        this.findOpenid(tx, userId),
      ]);
      await tx.teamMatchReminderDelivery.create({ data: { ...deliveryKey, teamId: row.teamId, status: 'sending' } });
      await tx.teamMatchReminder.update({ where, data: { sendingMatchId: matchId, sendingAt: new Date() } });
      return { match, team, openid: openid === row.recipientOpenid ? openid : undefined, teamId: row.teamId };
    }, { isolationLevel: 'ReadCommitted' });
    if (!claim) return;

    const { match, team, openid, teamId } = claim;
    if (!match || !team || !upcomingMatch(match) || ![match.homeTeamId, match.awayTeamId].includes(teamId)) {
      await this.settle(userId, matchId, 'skipped');
      return;
    }
    const result = openid
      ? await this.wechat.send(token, openid, match, teamId)
      : 'no_authorization';
    await this.settle(userId, matchId, result);
  }

  private async processQueue() {
    if (this.running) return;
    this.running = true;
    try {
      const { templateId } = this.wechat.settings;
      const overdue = await this.prisma.teamMatchReminderDelivery.findMany({
        where: { templateId, status: 'sending', createdAt: { lt: new Date(Date.now() - claimTimeout) } },
        select: { userId: true, matchId: true }, take: batchSize,
      });
      for (const { userId, matchId } of overdue) await this.settle(userId, matchId, 'unconfirmed');
      const publication = await this.prisma.teamMatchPublication.findFirst({
        where: { completedAt: null }, orderBy: [{ publishedAt: 'asc' }, { matchId: 'asc' }],
      });
      if (!publication) return;
      const teams = [publication.homeTeamId, publication.awayTeamId].filter((id): id is number => id !== null);
      const candidates = await this.prisma.teamMatchReminder.findMany({
        where: { templateId, teamId: { in: teams }, availableSince: { lt: publication.publishedAt }, sendingAt: null,
          userId: { gt: publication.cursorUserId },
        },
        select: { userId: true }, orderBy: { userId: 'asc' }, take: batchSize,
      });
      if (candidates.length) {
        const token = await this.wechat.getToken();
        const settled = await Promise.allSettled(candidates.map(({ userId }) => this.deliver(publication, userId, teams, token)));
        if (settled.some(({ status }) => status === 'rejected')) throw new Error('New match delivery batch failed');
      }
      await this.prisma.teamMatchPublication.updateMany({
        where: { matchId: publication.matchId, cursorUserId: publication.cursorUserId, completedAt: null },
        data: { cursorUserId: candidates[candidates.length - 1]?.userId ?? publication.cursorUserId,
          ...(candidates.length < batchSize && { completedAt: new Date() }) },
      });
    } catch {
      this.logger.warn('Could not process the new match notification queue');
    } finally {
      this.running = false;
    }
  }
}
