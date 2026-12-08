import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReferralService {
  constructor(private readonly prisma: PrismaService) {}

  async getTasks(userId: number, db: Prisma.TransactionClient = this.prisma) {
    const [player, team, referral, reward] = await Promise.all([
      db.playerProfile.findUnique({ where: { userId }, select: { profileScore: true } }),
      db.teamProfile.findUnique({ where: { userId }, select: { profileScore: true } }),
      db.referral.findFirst({
        where: {
          referrerId: userId,
          referredUser: {
            isActive: true,
            teamProfile: { isNot: null },
            publishedJobs: { some: { status: 'published', auditStatus: 1, deletedAt: null, teamId: { not: null } } },
          },
        },
        select: { id: true },
      }),
      db.referralReward.findUnique({ where: { userId }, select: { claimedAt: true } }),
    ]);

    const tasks = {
      registered: true,
      playerScore: Math.max(player?.profileScore ?? 0, team?.profileScore ?? 0) >= 70,
      invitedUser: !!referral,
    };
    const completedCount = Object.values(tasks).filter(Boolean).length;
    const total = Object.keys(tasks).length;
    return {
      tasks,
      completedCount,
      total,
      canClaim: !reward && completedCount === total,
      claimed: !!reward,
      claimedAt: reward?.claimedAt ?? null,
    };
  }

  async claimReward(userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const status = await this.getTasks(userId, tx);
      if (!status.claimed) {
        if (!status.canClaim) throw new BadRequestException('请先完成全部拉新任务');
        await tx.referralReward.createMany({ data: [{ userId }], skipDuplicates: true });
      }
      return { claimed: true };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
}
