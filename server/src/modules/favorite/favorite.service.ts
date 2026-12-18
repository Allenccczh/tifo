import { publicAgentOrTeamJob } from '../job/job-publication';
import { PUBLIC_PROFILE_WHERE } from '../../common/utils/profile-visibility';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FavoriteTargetType, SaveFavoriteDto } from './dto/save-favorite.dto';

type FavoriteTargetSummary = {
  id: number;
  title: string;
  subtitle?: string | null;
};

@Injectable()
export class FavoriteService {
  constructor(private prisma: PrismaService) {}

  private async assertTargetExists(targetType: FavoriteTargetType, targetId: number) {
    if (targetType === 'job') {
      const item = await this.prisma.job.findUnique({ where: { id: targetId, ...publicAgentOrTeamJob() } });
      if (!item || item.deletedAt) throw new NotFoundException('Job not found');
      return;
    }

    if (targetType === 'player') {
      const item = await this.prisma.playerProfile.findUnique({ where: { id: targetId, ...PUBLIC_PROFILE_WHERE } });
      if (!item) throw new NotFoundException('Player not found');
      return;
    }

    const item = await this.prisma.teamProfile.findUnique({ where: { id: targetId, ...PUBLIC_PROFILE_WHERE } });
    if (!item) throw new NotFoundException('Team not found');
  }

  private async getTargetSummary(targetType: FavoriteTargetType, targetId: number, includeAgent: boolean): Promise<FavoriteTargetSummary | null> {
    if (targetType === 'job') {
      const job = await this.prisma.job.findUnique({
        where: { id: targetId, ...(includeAgent ? publicAgentOrTeamJob() : { agentId: null }) },
        include: { team: { select: { teamName: true } }, agent: { select: { name: true } } },
      });
      return job && !job.deletedAt ? { id: job.id, title: job.title, subtitle: job.agent?.name || job.team?.teamName } : null;
    }

    if (targetType === 'player') {
      const player = await this.prisma.playerProfile.findUnique({
        where: { id: targetId, ...PUBLIC_PROFILE_WHERE },
        select: { id: true, realName: true, residenceLocation: true },
      });
      return player ? { id: player.id, title: player.realName, subtitle: player.residenceLocation } : null;
    }

    const team = await this.prisma.teamProfile.findUnique({
      where: { id: targetId, ...PUBLIC_PROFILE_WHERE },
      select: { id: true, teamName: true, locationCity: true, locationProvince: true },
    });
    return team ? { id: team.id, title: team.teamName, subtitle: team.locationCity || team.locationProvince } : null;
  }

  async save(userId: number, dto: SaveFavoriteDto) {
    await this.assertTargetExists(dto.targetType, dto.targetId);

    return this.prisma.favorite.upsert({
      where: {
        userId_targetType_targetId: {
          userId,
          targetType: dto.targetType,
          targetId: dto.targetId,
        },
      },
      create: { userId, targetType: dto.targetType, targetId: dto.targetId },
      update: {},
    });
  }

  async remove(userId: number, targetType: FavoriteTargetType, targetId: number) {
    await this.prisma.favorite.deleteMany({ where: { userId, targetType, targetId } });
    return { ok: true };
  }

  async status(userId: number, targetType: FavoriteTargetType, targetId: number) {
    const count = await this.prisma.favorite.count({ where: { userId, targetType, targetId } });
    return { favorited: count > 0 };
  }

  async listMine(userId: number, includeAgent = true) {
    const favorites = await this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    const items = await Promise.all(
      favorites.map(async (item) => ({
        ...item,
        target: await this.getTargetSummary(item.targetType as FavoriteTargetType, item.targetId, includeAgent),
      })),
    );

    const visibleItems = items.filter((item) => item.target);
    return { items: visibleItems, total: visibleItems.length };
  }
}
