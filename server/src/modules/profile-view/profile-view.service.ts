import { PUBLIC_PROFILE_WHERE } from '../../common/utils/profile-visibility';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordViewDto } from './dto/record-view.dto';
import type { Role } from '../../common/roles';

const SEEN_AT_FIELDS = {
  player: 'playerProfileViewsSeenAt',
  team: 'teamProfileViewsSeenAt',
} as const;

@Injectable()
export class ProfileViewService {
  constructor(private prisma: PrismaService) {}

  async record(userId: number, dto: RecordViewDto, activeRole: Role | null) {
    if (activeRole !== 'player' && activeRole !== 'team') return { ok: true, skipped: 'role' };
    if (dto.targetType === 'player') {
      const target = await this.prisma.playerProfile.findUnique({ where: { id: dto.targetId } });
      if (target?.auditStatus === 3) return { ok: true, skipped: 'hidden' };
      if (target?.userId === userId) return { ok: true, skipped: 'self' };
    } else {
      const target = await this.prisma.teamProfile.findUnique({ where: { id: dto.targetId } });
      if (target?.auditStatus === 3) return { ok: true, skipped: 'hidden' };
      if (target?.userId === userId) return { ok: true, skipped: 'self' };
    }

    const viewer = await this.prisma.user.findUnique({ where: { id: userId } });
    if (viewer?.incognitoView) return { ok: true, skipped: 'incognito' };

    const viewerRole = activeRole;

    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const existing = await this.prisma.profileView.findFirst({
      where: {
        viewerId: userId,
        viewerRole,
        targetId: dto.targetId,
        targetType: dto.targetType,
        viewedAt: { gte: since },
      },
    });
    if (existing) return { ok: true, skipped: 'dedup' };

    await this.prisma.profileView.create({
      data: {
        viewerId: userId,
        viewerRole,
        targetId: dto.targetId,
        targetType: dto.targetType,
      },
    });
    return { ok: true };
  }

  private viewerKey(row: { viewerRole: string; viewerId: number }): string {
    return `${row.viewerRole}:${row.viewerId}`;
  }

  private async resolveTarget(userId: number, activeRole: Role | null) {
    if (activeRole !== 'player' && activeRole !== 'team') return null;
    const profile = activeRole === 'team'
      ? await this.prisma.teamProfile.findUnique({ where: { userId } })
      : await this.prisma.playerProfile.findUnique({ where: { userId } });
    return profile ? { target: activeRole, targetId: profile.id } : null;
  }

  private async visibleViews(target: 'player' | 'team', targetId: number, since: Date) {
    const viewerRole = target === 'player' ? 'team' : 'player';
    const rows = await this.prisma.profileView.findMany({
      where: {
        targetId,
        targetType: target,
        viewerRole,
        viewedAt: { gt: since },
      },
      orderBy: { viewedAt: 'desc' },
    });

    const dedup = new Map<string, typeof rows[0]>();
    for (const row of rows) {
      const key = this.viewerKey(row);
      if (!dedup.has(key)) dedup.set(key, row);
    }
    const uniqueRows = [...dedup.values()];

    // Use the same visible visitors for both the list and unread badge.
    const teamViewerIds = uniqueRows.filter((r) => r.viewerRole === 'team').map((r) => r.viewerId);
    const playerViewerIds = uniqueRows.filter((r) => r.viewerRole === 'player').map((r) => r.viewerId);
    const [teams, players] = await Promise.all([
      teamViewerIds.length
        ? this.prisma.teamProfile.findMany({ where: { userId: { in: teamViewerIds }, ...PUBLIC_PROFILE_WHERE }, select: { id: true, userId: true, teamName: true, teamShortName: true } })
        : Promise.resolve([]),
      playerViewerIds.length
        ? this.prisma.playerProfile.findMany({ where: { userId: { in: playerViewerIds }, ...PUBLIC_PROFILE_WHERE }, select: { id: true, userId: true, realName: true } })
        : Promise.resolve([]),
    ]);
    const teamByUser = new Map(teams.map((t) => [t.userId, t]));
    const playerByUser = new Map(players.map((p) => [p.userId, p]));

    const enriched = uniqueRows.map((row) =>
      row.viewerRole === 'team'
        ? { viewerRole: 'team' as const, viewedAt: row.viewedAt, team: teamByUser.get(row.viewerId) ?? null }
        : { viewerRole: 'player' as const, viewedAt: row.viewedAt, player: playerByUser.get(row.viewerId) ?? null },
    );

    const filtered = enriched.filter((row) => {
      if (target === 'player') return row.viewerRole === 'team' && row.team;
      return row.viewerRole === 'player' && row.player;
    });

    return filtered;
  }

  async listMine(userId: number, activeRole: Role | null) {
    const me = await this.resolveTarget(userId, activeRole);
    if (!me) return { target: null, items: [], total: 0 };
    const seenAt = new Date();
    const items = await this.visibleViews(me.target, me.targetId, new Date(seenAt.getTime() - 30 * 24 * 3600 * 1000));

    await this.prisma.user.update({
      where: { id: userId },
      data: { [SEEN_AT_FIELDS[me.target]]: seenAt },
    });
    return { target: me.target, items, total: items.length };
  }

  async clearMine(userId: number, activeRole: Role | null) {
    const me = await this.resolveTarget(userId, activeRole);
    if (!me) return { ok: true, deleted: 0 };
    const res = await this.prisma.profileView.deleteMany({
      where: { targetId: me.targetId, targetType: me.target },
    });
    return { ok: true, deleted: res.count };
  }

  async getSettings(userId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    return { incognitoView: user?.incognitoView ?? false };
  }

  async updateSettings(userId: number, incognito: boolean) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { incognitoView: incognito },
    });
    return { incognitoView: incognito };
  }

  async unreadCount(userId: number, activeRole: Role | null) {
    const me = await this.resolveTarget(userId, activeRole);
    if (!me) return { count: 0 };
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const seenAt = user?.[SEEN_AT_FIELDS[me.target]];
    const since = new Date(Math.max(Date.now() - 30 * 24 * 3600 * 1000, seenAt?.getTime() ?? 0));
    const items = await this.visibleViews(me.target, me.targetId, since);
    return { count: items.length };
  }
}

