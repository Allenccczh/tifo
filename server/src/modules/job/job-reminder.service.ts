import { ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { JobPublication, JobReminder, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { JobReminderDecisionDto } from './dto/job-reminder.dto';
import { acceptingJob, jobFilterWhere, publicationFilterWhere, type JobMatchFilters } from './job-publication';
import { JobReminderWechatService } from './job-reminder-wechat.service';

const clearClaim = { sendingJobId: null, sendingAt: null };
const accountEligible: Prisma.UserWhereInput = {
  isActive: true,
  OR: [{ playerProfile: { isNot: null } }, { roleEntries: { some: { role: 'player' } } }],
};
const sending = (record: JobReminder | null) =>
  !!record?.sendingAt && Date.now() - record.sendingAt.getTime() < 30_000;
const batchSize = 20;
const persistedFilters = (filters: JobMatchFilters) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));

@Injectable()
export class JobReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobReminderService.name);
  private timer?: ReturnType<typeof setInterval>;
  private processing = false;

  constructor(private readonly prisma: PrismaService, private readonly wechat: JobReminderWechatService) {}

  onModuleInit() {
    if (this.wechat.mode) this.timer = setInterval(() => void this.processNext(), 1000);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private key(userId: number) {
    return { userId, templateId: this.wechat.templateId };
  }

  private async eligibleOpenid(tx: Prisma.TransactionClient, userId: number) {
    if (!this.wechat.mode) return;
    const user = await tx.user.findFirst({
      where: { id: userId, ...accountEligible }, select: { openid: true },
    });
    if (user && this.wechat.usableOpenid(user.openid)) return user.openid;
  }

  private async requireEligible(userId: number) {
    const openid = await this.eligibleOpenid(this.prisma, userId);
    if (!openid) throw new ForbiddenException('当前账号暂不能订阅职位提醒');
    return openid;
  }

  private async lockAccount(tx: Prisma.TransactionClient, userId: number) {
    await tx.$queryRaw`SELECT id FROM \`user\` WHERE id = ${userId} FOR UPDATE`;
  }

  async status(userId: number) {
    const openid = await this.eligibleOpenid(this.prisma, userId);
    if (!openid) return { mode: 'off' as const };
    const key = this.key(userId);
    const record = await this.prisma.jobReminder.findUnique({ where: { userId_templateId: key } });
    const row = record?.recipientOpenid === openid ? record : null;
    return {
      mode: 'wechat' as const,
      templateId: key.templateId,
      filters: row?.filters ?? null,
      available: !!row?.availableSince && !row.sendingAt,
      sending: sending(row),
      lastOutcome: row?.sendingAt && !sending(row) ? 'unconfirmed' : row?.lastOutcome,
      lastSentJobId: row?.lastSentJobId ?? null,
    };
  }

  async recordDecision(userId: number, input: JobReminderDecisionDto, supportsAgent = false) {
    const openid = await this.requireEligible(userId);
    const key = this.key(userId);
    if (input.templateId !== key.templateId) throw new ForbiddenException('订阅模板已更新，请重试');
    const attempt = { ...key, attemptId: input.attemptId };
    const decisionKey = { userId_templateId_attemptId: attempt };
    if (await this.prisma.jobReminderDecision.findUnique({ where: decisionKey })) return this.status(userId);
    await this.wechat.verifyIdentity(openid, input.code);
    await this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      if (openid !== await this.eligibleOpenid(tx, userId)) throw new ForbiddenException('订阅身份已变更');
      if (await tx.jobReminderDecision.findUnique({ where: decisionKey })) return;
      const where = { userId_templateId: key };
      const row = await tx.jobReminder.findUnique({ where });
      const accept = input.decision === 'accept' && !sending(row)
        && (row?.recipientOpenid !== openid || !row.availableSince || !!row.sendingAt);
      const grant = accept ? { recipientOpenid: openid, availableSince: new Date(), lastOutcome: null, ...clearClaim } : {};
      const filters = persistedFilters(input.filters);
      await tx.jobReminder.upsert({
        where,
        create: { ...key, filters, supportsAgent, ...grant },
        update: accept ? { filters, supportsAgent, ...grant } : {},
      });
      await tx.jobReminderDecision.create({ data: { ...attempt, decision: input.decision } });
    });
    return this.status(userId);
  }

  async updateFilters(userId: number, filters: JobMatchFilters, supportsAgent = false) {
    await this.requireEligible(userId);
    await this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      const where = { userId_templateId: this.key(userId) };
      const row = await tx.jobReminder.findUnique({ where });
      if (!row) throw new NotFoundException('请先订阅职位提醒');
      await tx.jobReminder.update({
        where,
        data: { filters: persistedFilters(filters), supportsAgent, ...(row.availableSince && !row.sendingAt && { availableSince: new Date() }) },
      });
    });
    return this.status(userId);
  }

  async cancel(userId: number) {
    await this.requireEligible(userId);
    await this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      await tx.jobReminder.updateMany({ where: this.key(userId), data: { availableSince: null, lastOutcome: null } });
    });
    return this.status(userId);
  }

  private async claim(publication: JobPublication, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      const key = this.key(userId);
      const where = { userId_templateId: key };
      const row = await tx.jobReminder.findUnique({ where });
      if (!row?.availableSince || row.availableSince > publication.publishedAt || row.sendingAt) return;
      const openid = await this.eligibleOpenid(tx, userId);
      if (!openid || openid !== row.recipientOpenid) return;
      const delivery = { ...key, jobId: publication.jobId };
      if (await tx.jobReminderDelivery.findUnique({ where: { userId_templateId_jobId: delivery } })) return;
      const filters = row.filters as JobMatchFilters;
      const job = await tx.job.findFirst({
        where: {
          id: publication.jobId,
          ...(!row.supportsAgent && { agentId: null }),
          publication: { is: publicationFilterWhere(filters) },
          AND: [
            acceptingJob(), jobFilterWhere(filters),
            { OR: [{ publishedById: null }, { publishedById: { not: userId } }] },
            { OR: [{ teamId: null }, { team: { userId: { not: userId } } }] },
            { OR: [{ agentId: null }, { agent: { userId: { not: userId } } }] },
          ],
        },
        select: {
          id: true, title: true, locationCity: true, locationProvince: true,
          team: { select: { teamName: true, teamShortName: true } },
          agent: { select: { name: true } },
        },
      });
      if (!job) return;
      const fullName = (job.agent?.name || job.team?.teamName || '').trim();
      const teamName = [...fullName].length > 20 ? job.team?.teamShortName?.trim() || fullName : fullName;
      if (!job.title.trim() || !teamName) return;
      await tx.jobReminderDelivery.create({ data: { ...delivery, status: 'sending' } });
      await tx.jobReminder.update({ where, data: { sendingJobId: job.id, sendingAt: new Date() } });
      return {
        openid,
        jobId: job.id,
        title: job.title,
        teamName,
        location: job.locationCity?.trim() || job.locationProvince?.trim() || '未注明',
      };
    }, { isolationLevel: 'ReadCommitted' });
  }

  private async deliver(publication: JobPublication, userId: number, token: string) {
    const claim = await this.claim(publication, userId);
    if (!claim) return;
    const result = await this.wechat.send(token, claim.openid, claim);
    const key = this.key(userId);
    await this.prisma.$transaction([
      this.prisma.jobReminderDelivery.updateMany({
        where: { ...key, jobId: claim.jobId, status: 'sending' },
        data: { status: result, completedAt: new Date() },
      }),
      this.prisma.jobReminder.updateMany({
        where: { ...key, sendingJobId: claim.jobId },
        data: {
          ...clearClaim, lastOutcome: result,
          ...(result !== 'failed' && { availableSince: null }),
          ...(result === 'sent' && { lastSentJobId: claim.jobId }),
        },
      }),
    ]);
  }

  private async processNext() {
    if (this.processing) return;
    this.processing = true;
    try {
      const publication = await this.prisma.jobPublication.findFirst({
        where: { completedAt: null }, orderBy: [{ publishedAt: 'asc' }, { jobId: 'asc' }],
      });
      if (!publication) return;
      const candidates = await this.prisma.jobReminder.findMany({
        where: {
          templateId: this.wechat.templateId,
          availableSince: { lte: publication.publishedAt },
          sendingAt: null,
          userId: { gt: publication.cursorUserId },
        },
        select: { userId: true }, orderBy: { userId: 'asc' }, take: batchSize,
      });
      if (candidates.length) {
        const token = await this.wechat.getAccessToken();
        const settled = await Promise.allSettled(candidates.map(({ userId }) => this.deliver(publication, userId, token)));
        if (settled.some((result) => result.status === 'rejected')) throw new Error('Job delivery batch failed');
      }
      await this.prisma.jobPublication.updateMany({
        where: { jobId: publication.jobId, cursorUserId: publication.cursorUserId, completedAt: null },
        data: {
          cursorUserId: candidates[candidates.length - 1]?.userId ?? publication.cursorUserId,
          ...(candidates.length < batchSize && { completedAt: new Date() }),
        },
      });
    } catch {
      this.logger.warn('Could not process the new job notification queue');
    } finally {
      this.processing = false;
    }
  }
}
