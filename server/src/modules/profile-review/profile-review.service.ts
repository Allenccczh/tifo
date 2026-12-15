import { Injectable, NotFoundException } from '@nestjs/common';
import type { ProfileReview } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { openProfileReview, reviewableJob, type ProfileReviewKind } from './profile-review-round';

@Injectable()
export class ProfileReviewService {
  constructor(private readonly prisma: PrismaService) {}

  private async view(review: ProfileReview) {
    const job = review.kind === 'job' ? await this.prisma.job.findFirst({
      where: reviewableJob(review.profileId, review.userId), select: { title: true },
    }) : null;
    return {
      id: review.id,
      ...(review.kind === 'job' && { jobTitle: job?.title }),
      kind: review.kind,
      outcome: review.outcome,
      reason: review.reason,
      resolvedAt: review.resolvedAt,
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
      return existing ?? tx.profileReview.create({
        data: { ...result, reason: outcome === 'reject' ? job.rejectReason : null },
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
}
