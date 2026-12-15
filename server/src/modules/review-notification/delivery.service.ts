import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Prisma, ProfileReview, ReviewNotificationDelivery } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { digest, OfficialAccount, WechatError } from './official-account';
import { FollowersService } from './followers.service';

const roles = { player: '球员', team: '球队', agent: '经纪人' };
type Role = keyof typeof roles;

export function message(oa: OfficialAccount, review: ProfileReview, openid: string) {
  const role = roles[review.kind as Role];
  const approved = review.outcome === 'approve';
  if (!role || !review.resolvedAt || (!approved && review.outcome !== 'reject')) return;
  const at = new Date(review.resolvedAt.getTime() + 8 * 3600_000);
  const time = { value: at.getUTCFullYear() + '年' + (at.getUTCMonth() + 1) + '月' +
    at.getUTCDate() + '日 ' + at.toISOString().slice(11, 16) };
  return {
    touser: openid,
    template_id: approved ? oa.approved : oa.rejected,
    client_msg_id: digest(oa.appId, oa.miniId, 'profile-review', String(review.id), review.resolvedAt.toISOString()).slice(0, 32),
    miniprogram: { appid: oa.miniId, pagepath: 'pages/profile/review-result/review-result?id=' + review.id },
    data: approved ? { thing9: { value: role }, time7: time } : { time8: time, thing10: { value: role + '资料认证' } },
  };
}

@Injectable()
export class DeliveryService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(DeliveryService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private db: PrismaService, private oa: OfficialAccount, private followers: FollowersService) {}

  onModuleInit() {
    if (this.oa.enabled) this.timer = setInterval(() => void this.tick(), 1000);
  }

  onModuleDestroy() { clearInterval(this.timer); }

  private async recipient(tx: Prisma.TransactionClient, userId: number, at: Date) {
    if (!this.oa.allows(userId)) return;
    const setting = await tx.reviewNotificationSetting.findUnique({
      where: { userId }, include: { user: { select: { isActive: true, unionid: true, openid: true } } },
    });
    const unionid = setting?.user.unionid;
    if (!setting || !setting.user.isActive || !unionid || setting.consentedAt > at ||
        !this.oa.consented(setting, setting.user)) return;
    const match = await this.followers.find(tx, unionid);
    if (match?.openid && match.unionid === unionid && match.followedAt && match.followedAt <= at) {
      return { key: match.key, openid: match.openid, unionid };
    }
  }

  // Called while the profile is locked, immediately before settling the open round.
  async enqueue(tx: Prisma.TransactionClient, kind: Role, profileId: number, userId: number) {
    const recipient = await this.recipient(tx, userId, new Date());
    if (!recipient) return;
    const review = await tx.profileReview.findFirst({
      where: { kind, profileId, userId, outcome: null }, orderBy: { id: 'desc' }, select: { id: true },
    });
    if (review) await tx.reviewNotificationDelivery.create({
      data: { reviewId: review.id, appId: this.oa.appId, recipientKey: recipient.key },
    });
  }

  async tick() {
    if (this.running || !this.oa.enabled) return;
    this.running = true;
    try {
      const table = this.db.reviewNotificationDelivery;
      const appId = this.oa.appId;
      await table.updateMany({
        where: { appId, status: 'sending', claimedAt: { lt: new Date(Date.now() - 120_000) } },
        data: { status: 'unconfirmed', lastError: 'worker_interrupted' },
      });
      const pending = await table.findMany({
        where: { appId, status: 'pending', availableAt: { lte: new Date() } },
        orderBy: { availableAt: 'asc' }, take: 5, include: { review: true },
      });
      await Promise.all(pending.map(task => this.deliver(task).catch(() => this.log.warn('审核通知任务处理异常'))));
    } catch {
      this.log.warn('审核通知队列读取失败');
    } finally {
      this.running = false;
    }
  }

  private async deliver(task: ReviewNotificationDelivery & { review: ProfileReview }) {
    const { review, reviewId, attempts, recipientKey } = task;
    const table = this.db.reviewNotificationDelivery;
    const claimed = await table.updateMany({
      where: { reviewId, status: 'pending', attempts },
      data: { status: 'sending', claimedAt: new Date(), attempts: { increment: 1 } },
    });
    if (!claimed.count) return;
    const finish = (status: string, lastError: string | null = null, msgId?: string) => table.updateMany({
      where: { reviewId, status: 'sending' },
      data: { status, msgId, lastError,
        ...(status === 'pending' && { availableAt: new Date(Date.now() + 5000 * (attempts + 1)) }) },
    });
    const at = review.resolvedAt;
    if (!at || Date.now() - at.getTime() > 10 * 60_000) return finish('skipped', 'expired');
    let sending = false;
    try {
      const match = await this.recipient(this.db, review.userId, at);
      if (match?.key !== recipientKey) return finish('skipped', 'ineligible');
      const body = message(this.oa, review, match.openid);
      if (!body) return finish('skipped', 'invalid_review');
      await this.oa.verifyTemplates();
      if (!await this.followers.verify(match.openid, match.unionid) ||
          (await this.recipient(this.db, review.userId, at))?.key !== recipientKey) {
        return finish('skipped', 'unmatched');
      }
      sending = true;
      const msgId = await this.oa.send(body);
      return finish('accepted', null, msgId);
    } catch (err) {
      const code = err instanceof WechatError ? err.code : undefined;
      if (sending && code === undefined) return finish('unconfirmed', 'unknown_send_result');
      const retry = !sending || [-1, 40001, 40014, 42001].includes(code!);
      return finish(retry && attempts < 2 ? 'pending' : 'failed', code === undefined ? 'preflight' : 'wechat_' + code);
    }
  }

  async receipt(openid: string, msgId: string, status: string) {
    const appId = this.oa.appId;
    const recipientKey = digest(appId, openid);
    const ok = status === 'success';
    const table = this.db.reviewNotificationDelivery;
    const result = await table.updateMany({
      where: { appId, msgId, recipientKey, status: 'accepted' },
      data: { status: ok ? 'delivered' : 'failed', lastError: ok ? null :
        status.includes('user block') ? 'user_block' : 'delivery_failed' },
    });
    // A receipt may arrive while the send response is still being persisted.
    if (!result.count && await table.findFirst({
      where: { appId, recipientKey, OR: [{ status: 'sending' }, { status: 'accepted', msgId }] },
    })) {
      throw new Error('Receipt arrived before message ID');
    }
  }
}
