import type { Prisma } from '@prisma/client';
import { publicJob } from '../job/job-publication';

export async function recordReferralCompletion(tx: Prisma.TransactionClient, userId: number) {
  await tx.referral.updateMany({
    where: {
      referredUserId: userId,
      completedAt: null,
      referredUser: {
        isActive: true,
        teamProfile: { isNot: null },
        publishedJobs: { some: { ...publicJob, teamId: { not: null } } },
      },
    },
    data: { completedAt: new Date() },
  });
}
