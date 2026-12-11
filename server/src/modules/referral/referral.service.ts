import { createHash } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  BatchCreateReferralRewardLinksDto,
  ListReferralRewardLinksDto,
} from './dto/referral-reward-admin.dto';

const MAX_REWARD_URL_LENGTH = 1000;
const MAX_UNSIGNED_INT = 4294967295;
const WRAPPING_QUOTES_RE = /^[\s"'“”‘’]+|[\s"'“”‘’]+$/g;
const DISALLOWED_URL_CHARS_RE = /[\s\u0000-\u001F\u007F]/;

const REWARD_SELECT = {
  id: true,
  claimedAt: true,
  rewardLink: { select: { url: true, note: true } },
} as const;

type ClaimedRewardPayload = {
  claimed: true;
  claimedAt: Date;
  rewardUrl: string;
  rewardNote: string | null;
};

function toClaimedPayload(
  claimedAt: Date,
  link: { url: string; note: string | null },
): ClaimedRewardPayload {
  return {
    claimed: true,
    claimedAt,
    rewardUrl: link.url,
    rewardNote: link.note,
  };
}

export function normalizeRewardUrl(raw: string): string {
  const cleaned = raw.replace(WRAPPING_QUOTES_RE, '').trim();
  if (!cleaned) throw new Error('链接不能为空');
  if (cleaned.length > MAX_REWARD_URL_LENGTH) {
    throw new Error(`链接长度不能超过 ${MAX_REWARD_URL_LENGTH} 个字符`);
  }
  if (DISALLOWED_URL_CHARS_RE.test(cleaned)) {
    throw new Error('链接不能包含空格或控制字符');
  }
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error('不是有效的网址格式');
  }
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
    throw new Error('仅支持 http:// 或 https:// 链接');
  }
  return cleaned;
}

export function hashRewardUrl(url: string): string {
  return createHash('sha256').update(url).digest('hex');
}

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
      db.referralReward.findUnique({ where: { userId }, select: REWARD_SELECT }),
    ]);

    const tasks = {
      registered: true,
      playerScore: Math.max(player?.profileScore ?? 0, team?.profileScore ?? 0) >= 70,
      invitedUser: !!referral,
    };
    const completedCount = Object.values(tasks).filter(Boolean).length;
    const total = Object.keys(tasks).length;
    const claimed = Boolean(reward?.rewardLink);
    return {
      tasks,
      completedCount,
      total,
      canClaim: !claimed && (completedCount === total || Boolean(reward)),
      claimed,
      claimedAt: claimed ? reward!.claimedAt : null,
      rewardUrl: reward?.rewardLink?.url ?? null,
      rewardNote: reward?.rewardLink?.note ?? null,
    };
  }

  async claimReward(userId: number): Promise<ClaimedRewardPayload> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Serialize concurrent claims from the same user so a second request waits
        // and idempotently returns the first request's assigned link even when stock = 1.
        await tx.$queryRaw(Prisma.sql`SELECT id FROM user WHERE id = ${userId} FOR UPDATE`);

        const existing = await tx.referralReward.findUnique({
          where: { userId },
          select: REWARD_SELECT,
        });
        if (existing?.rewardLink) {
          return toClaimedPayload(existing.claimedAt, existing.rewardLink);
        }

        if (!existing) {
          const status = await this.getTasks(userId, tx);
          if (!status.canClaim) throw new BadRequestException('请先完成全部拉新任务');
        }

        const [lockedLink] = await tx.$queryRaw<
          Array<{ id: bigint | number; url: string; note: string | null }>
        >(Prisma.sql`
          SELECT id, url, note
          FROM referral_reward_link
          WHERE status = 'available' AND assigned_user_id IS NULL
          ORDER BY id ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        `);
        if (!lockedLink) {
          throw new BadRequestException('奖励暂已领完，请稍后重试或联系客服');
        }

        const lockedLinkId = Number(lockedLink.id);
        const now = new Date();
        const updated = await tx.referralRewardLink.updateMany({
          where: { id: lockedLinkId, status: 'available', assignedUserId: null },
          data: { status: 'assigned', assignedUserId: userId, assignedAt: now },
        });
        if (updated.count !== 1) {
          throw new BadRequestException('奖励分配冲突，请重试');
        }

        if (existing) {
          await tx.referralReward.update({
            where: { id: existing.id },
            data: { rewardLinkId: lockedLinkId, claimedAt: now },
          });
        } else {
          await tx.referralReward.create({
            data: { userId, rewardLinkId: lockedLinkId, claimedAt: now },
          });
        }

        return toClaimedPayload(now, lockedLink);
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.prisma.referralReward.findUnique({
          where: { userId },
          select: REWARD_SELECT,
        });
        if (existing?.rewardLink) {
          return toClaimedPayload(existing.claimedAt, existing.rewardLink);
        }
      }
      throw error;
    }
  }

  async listLinksForAdmin(dto: ListReferralRewardLinksDto) {
    const page = dto.page ?? 1;
    const pageSize = dto.pageSize ?? 20;
    const keyword = dto.keyword?.trim();

    const where: Prisma.ReferralRewardLinkWhereInput = {};
    if (dto.status === 'available' || dto.status === 'assigned') {
      where.status = dto.status;
    }
    if (keyword) {
      const numericId = /^\d+$/.test(keyword) ? Number.parseInt(keyword, 10) : null;
      const userOr: Prisma.UserWhereInput[] = [
        { nickname: { contains: keyword } },
        { phone: { contains: keyword } },
        { playerProfile: { is: { realName: { contains: keyword } } } },
        { teamProfile: { is: { teamName: { contains: keyword } } } },
      ];
      if (numericId !== null && numericId >= 1 && numericId <= MAX_UNSIGNED_INT) {
        userOr.push({ id: numericId });
      }
      where.OR = [
        { url: { contains: keyword } },
        { note: { contains: keyword } },
        { assignedUser: { is: { OR: userOr } } },
      ];
    }

    const [rows, total, totalAll, availableCount, assignedCount] = await Promise.all([
      this.prisma.referralRewardLink.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          url: true,
          note: true,
          status: true,
          assignedUserId: true,
          assignedAt: true,
          createdAt: true,
          assignedUser: {
            select: {
              id: true,
              nickname: true,
              phone: true,
              playerProfile: { select: { realName: true } },
              teamProfile: { select: { teamName: true } },
            },
          },
          creator: {
            select: { id: true, nickname: true, phone: true },
          },
        },
      }),
      this.prisma.referralRewardLink.count({ where }),
      this.prisma.referralRewardLink.count(),
      this.prisma.referralRewardLink.count({ where: { status: 'available' } }),
      this.prisma.referralRewardLink.count({ where: { status: 'assigned' } }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        url: row.url,
        note: row.note,
        status: row.status as 'available' | 'assigned',
        assignedAt: row.assignedAt,
        createdAt: row.createdAt,
        assignedUser: row.assignedUser
          ? {
              id: row.assignedUser.id,
              nickname: row.assignedUser.nickname,
              phone: row.assignedUser.phone,
              playerName: row.assignedUser.playerProfile?.realName ?? null,
              teamName: row.assignedUser.teamProfile?.teamName ?? null,
            }
          : null,
        creator: row.creator,
      })),
      total,
      page,
      pageSize,
      stats: {
        total: totalAll,
        available: availableCount,
        assigned: assignedCount,
      },
    };
  }

  async batchCreateLinks(operatorId: number, dto: BatchCreateReferralRewardLinksDto) {
    const note = dto.note?.trim() || null;
    const errors: string[] = [];
    const seen = new Set<string>();
    const toInsert: Array<{ url: string; urlHash: string; note: string | null; createdBy: number }> = [];

    dto.urls.forEach((raw, index) => {
      try {
        const url = normalizeRewardUrl(raw);
        const urlHash = hashRewardUrl(url);
        if (seen.has(urlHash)) return;
        seen.add(urlHash);
        toInsert.push({ url, urlHash, note, createdBy: operatorId });
      } catch (err) {
        const reason = err instanceof Error ? err.message : '链接格式错误';
        errors.push(`第 ${index + 1} 条：${reason}`);
      }
    });

    if (errors.length > 0) {
      const preview = errors.slice(0, 5).join('；');
      const suffix = errors.length > 5 ? `（共 ${errors.length} 条格式错误）` : '';
      throw new BadRequestException(`链接格式校验失败：${preview}${suffix}`);
    }

    const { createdCount, skippedDuplicateCount } = await this.prisma.$transaction(async (tx) => {
      const result = await tx.referralRewardLink.createMany({
        data: toInsert,
        skipDuplicates: true,
      });
      const inserted = result.count;
      const skipped = dto.urls.length - inserted;

      if (inserted > 0) {
        await tx.auditLog.create({
          data: {
            operatorId,
            targetType: 'referral_reward_link',
            targetId: 0,
            action: 'batch_create',
            afterData: {
              note,
              totalSubmitted: dto.urls.length,
              createdCount: inserted,
              skippedDuplicateCount: skipped,
            } as any,
          },
        });
      }
      return { createdCount: inserted, skippedDuplicateCount: skipped };
    });

    return {
      totalSubmitted: dto.urls.length,
      createdCount,
      skippedDuplicateCount,
    };
  }

  async deleteLink(operatorId: number, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const link = await tx.referralRewardLink.findUnique({ where: { id } });
      if (!link) throw new NotFoundException('奖励链接不存在');
      if (link.status !== 'available' || link.assignedUserId !== null) {
        throw new BadRequestException('已发放的奖励链接不可删除');
      }

      const deleted = await tx.referralRewardLink.deleteMany({
        where: { id, status: 'available', assignedUserId: null },
      });
      if (deleted.count !== 1) {
        const current = await tx.referralRewardLink.findUnique({ where: { id }, select: { id: true } });
        if (!current) throw new NotFoundException('奖励链接不存在');
        throw new BadRequestException('已发放的奖励链接不可删除');
      }
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'referral_reward_link',
          targetId: id,
          action: 'delete',
          beforeData: {
            id: link.id,
            url: link.url,
            note: link.note,
            status: link.status,
          } as any,
        },
      });
    });

    return { ok: true };
  }
}
