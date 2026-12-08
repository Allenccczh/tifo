import {
  ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit,
} from '@nestjs/common';
import type { ProfileReview } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { openProfileReview, reviewableJob, type ProfileReviewKind } from './profile-review-round';
import { ProfileReviewWechatService } from './profile-review-wechat.service';

export type SubscriptionDecision = {
  attemptId: string;
  templateId: string;
  decision: 'accept' | 'reject';
  code?: string;
};

@Injectable()
export class ProfileReviewService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProfileReviewService.name);
  private timer?: ReturnType<typeof setInterval>;
  private processing = false;

  constructor(private readonly prisma: PrismaService, private readonly wechat: ProfileReviewWechatService) {}

  onModuleInit() {
    if (this.wechat.mode) this.timer = setInterval(() => void this.processQueue(), 1500);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async view(review: ProfileReview) {
    const user = await this.prisma.user.findUnique({
      where: { id: review.userId },
      select: { openid: true, isActive: true },
    });
    const job = review.kind === 'job' ? await this.prisma.job.findFirst({
      where: reviewableJob(review.profileId, review.userId), select: { title: true },
    }) : null;
    const templateId = (review.kind !== 'job' || job) && user?.isActive && this.wechat.canSubscribe(user.openid)
      ? this.wechat.templateId : null;
    return {
      id: review.id,
      ...(review.kind === 'job' && { jobTitle: job?.title }),
      kind: review.kind,
      outcome: review.outcome,
      reason: review.reason,
      resolvedAt: review.resolvedAt,
      subscribed: !review.outcome && review.recipientOpenid === user?.openid && review.templateId === templateId,
      templateId: review.outcome ? null : templateId,
    };
  }

  async current(userId: number, kind: Exclude<ProfileReviewKind, 'job'>) {
    const review = await this.prisma.profileReview.findFirst({ where: { userId, kind }, orderBy: { id: 'desc' } });
    return review ? this.view(review) : null;
  }

  async prepareJobReview(userId: number, jobId: number) {
    const review = await this.prisma.$transaction(async (tx) => {
      // Serialize opening a round with the admin update that settles this job.
      await tx.$queryRaw`SELECT id FROM job WHERE id = ${jobId} FOR UPDATE`;
      const job = await tx.job.findFirst({
        where: reviewableJob(jobId, userId),
        select: { status: true, auditStatus: true, rejectReason: true },
      });
      if (!job) throw new NotFoundException('未找到该职位');
      if (job.status === 'published' && job.auditStatus === 0) return openProfileReview(tx, 'job', jobId, userId);
      const outcome = job.status !== 'published' ? 'cancel' : job.auditStatus === 1 ? 'approve' : 'reject';
      const result = { kind: 'job', profileId: jobId, userId, outcome };
      const existing = await tx.profileReview.findFirst({ where: result, orderBy: { id: 'desc' } });
      // Already moderated before opening the submission screen: show the result without offering a grant.
      return existing ?? tx.profileReview.create({
        data: { ...result, reason: outcome === 'reject' ? job.rejectReason : null, deliveryState: 'not_requested' },
      });
    }, { isolationLevel: 'ReadCommitted' });
    return this.view(review);
  }

  private async owned(userId: number, id: number) {
    const review = await this.prisma.profileReview.findFirst({ where: { id, userId } });
    if (!review) throw new NotFoundException('未找到本次审核记录');
    return review;
  }

  async detail(userId: number, id: number) {
    return this.view(await this.owned(userId, id));
  }

  async recordDecision(userId: number, id: number, input: SubscriptionDecision) {
    const review = await this.owned(userId, id);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { openid: true, isActive: true } });
    if (!user?.isActive || !this.wechat.canSubscribe(user.openid) || input.templateId !== this.wechat.templateId) {
      throw new ForbiddenException('当前账号暂不能订阅审核结果');
    }
    const attempt = { reviewId: id, attemptId: input.attemptId };
    const where = { reviewId_attemptId: attempt };
    if (await this.prisma.profileReviewDecision.findUnique({ where })) return this.detail(userId, id);

    await this.wechat.verifyIdentity(user.openid, input.code);
    await this.prisma.$transaction(async (tx) => {
      if (review.kind === 'job') {
        await tx.$queryRaw`SELECT id FROM job WHERE id = ${review.profileId} FOR UPDATE`;
        if (!await tx.job.findFirst({ where: reviewableJob(review.profileId, userId), select: { id: true } })) {
          throw new NotFoundException('未找到该职位');
        }
      }
      await tx.$queryRaw`SELECT id FROM profile_review WHERE id = ${review.id} FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: userId }, select: { openid: true, isActive: true } });
      if (current?.openid !== user.openid || !current.isActive) throw new ForbiddenException('订阅身份已变更');
      const stored = await tx.profileReviewDecision.createMany({
        data: [{ ...attempt, decision: input.decision, templateId: input.templateId }],
        skipDuplicates: true,
      });
      if (stored.count && input.decision === 'accept') {
        const recipient = { recipientOpenid: user.openid, templateId: input.templateId };
        const pending = await tx.profileReview.updateMany({
          where: { id, outcome: null },
          data: { ...recipient, deliveryState: 'subscribed' },
        });
        // Moderation may finish while the publisher is answering the WeChat prompt.
        if (!pending.count && review.kind === 'job') await tx.profileReview.updateMany({
          where: { id, outcome: { in: ['approve', 'reject'] }, deliveryState: null },
          data: { ...recipient, deliveryState: 'queued' },
        });
      }
    });
    return this.detail(userId, id);
  }

  private async processQueue() {
    if (this.processing) return;
    this.processing = true;
    try {
      await this.prisma.profileReview.updateMany({
        where: { templateId: this.wechat.templateId, deliveryState: 'sending', claimedAt: { lt: new Date(Date.now() - 60_000) } },
        data: { deliveryState: 'unconfirmed' },
      });
      const reviews = await this.prisma.profileReview.findMany({
        where: { deliveryState: 'queued', templateId: this.wechat.templateId },
        orderBy: { id: 'asc' },
        take: 10,
      });
      if (!reviews.length) return;
      const token = await this.wechat.getAccessToken();
      const results = await Promise.allSettled(reviews.map(async (review) => {
        const { id, outcome, kind, resolvedAt, recipientOpenid } = review;
        if (!resolvedAt || (outcome !== 'approve' && outcome !== 'reject')
          || (kind !== 'player' && kind !== 'team' && kind !== 'agent' && kind !== 'job')) return;
        const claimed = await this.prisma.profileReview.updateMany({
          where: { id, deliveryState: 'queued' },
          data: { deliveryState: 'sending', claimedAt: new Date() },
        });
        if (!claimed.count) return;
        const user = await this.prisma.user.findUnique({
          where: { id: review.userId }, select: { openid: true, isActive: true },
        });
        let deliveryState = 'not_authorized';
        const eligible = kind !== 'job' || await this.prisma.job.findFirst({
          where: reviewableJob(review.profileId, review.userId), select: { id: true },
        });
        if (eligible && user?.isActive && recipientOpenid === user.openid && this.wechat.canSubscribe(user.openid)) {
          deliveryState = await this.wechat.send(token, user.openid, { id, outcome, kind, resolvedAt });
        }
        await this.prisma.profileReview.updateMany({
          where: { id, deliveryState: 'sending' }, data: { deliveryState },
        });
      }));
      if (results.some(({ status }) => status === 'rejected')) this.logger.warn('A profile review notification failed to process');
    } catch {
      this.logger.warn('Could not process the profile review notification queue');
    } finally {
      this.processing = false;
    }
  }
}
