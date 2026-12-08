import type { Job, Prisma } from '@prisma/client';
import { activeTeamManager } from '../team-member/team-member.service';

export type ProfileReviewKind = 'player' | 'team' | 'agent' | 'job';

export function reviewableJob(id: number, userId: number): Prisma.JobWhereInput {
  return {
    id,
    deletedAt: null,
    OR: [
      { team: { userId } },
      { agent: { userId } },
      { publishedById: userId, team: { members: { some: { ...activeTeamManager, player: { userId } } } } },
    ],
  };
}

export async function openProfileReview(
  tx: Prisma.TransactionClient, kind: ProfileReviewKind, profileId: number, userId: number,
) {
  // The caller holds the profile or job row lock for this transaction.
  const existing = await tx.profileReview.findFirst({
    where: { kind, profileId, userId, outcome: null },
  });
  return existing ?? tx.profileReview.create({ data: { kind, profileId, userId } });
}

export async function settleJobReview(tx: Prisma.TransactionClient, job: Job) {
  if (job.deletedAt || job.status !== 'published') return finishProfileReview(tx, 'job', job.id, 'cancel');
  if (job.auditStatus === 0) return;
  const ownerSelect = { select: { userId: true } } as const;
  const publisher = await tx.job.findUniqueOrThrow({
    where: { id: job.id }, select: { team: ownerSelect, agent: ownerSelect },
  });
  const recipients = [publisher.team?.userId, publisher.agent?.userId]
    .filter((id): id is number => id != null);
  if (job.publishedById != null && !recipients.includes(job.publishedById) && await tx.job.findFirst({
    where: reviewableJob(job.id, job.publishedById), select: { id: true },
  })) recipients.push(job.publishedById);
  await tx.profileReview.updateMany({
    where: { kind: 'job', profileId: job.id, outcome: null, userId: { notIn: recipients } },
    data: { outcome: 'cancel', resolvedAt: new Date() },
  });
  if (job.auditStatus === 1) return finishProfileReview(tx, 'job', job.id, 'approve');
  if (job.auditStatus === 2) return finishProfileReview(tx, 'job', job.id, 'reject', job.rejectReason ?? undefined);
}

export async function finishProfileReview(
  tx: Prisma.TransactionClient, kind: ProfileReviewKind, profileId: number,
  outcome: 'approve' | 'reject' | 'cancel', reason?: string,
) {
  // A single conditional UPDATE serializes the result with a concurrently arriving decision.
  await tx.profileReview.updateMany({
    where: { kind, profileId, outcome: null },
    data: { outcome, resolvedAt: new Date(), reason },
  });
  if (outcome !== 'cancel') await tx.profileReview.updateMany({
    where: { kind, profileId, outcome, deliveryState: 'subscribed' },
    data: { deliveryState: 'queued' },
  });
}
