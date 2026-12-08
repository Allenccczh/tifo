import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MatchFilterDto } from './dto/match-filter.dto';

@Injectable()
export class MatchService {
  constructor(private prisma: PrismaService) {}

  async findAll(filter: MatchFilterDto) {
    const { page = 1, pageSize = 20, competitionType, status, city, dateFrom, dateTo, keyword } = filter;
    const where: any = {};

    if (competitionType) where.competitionType = competitionType;
    if (status) where.status = status;
    if (city) where.city = city;
    if (dateFrom || dateTo) {
      where.matchDate = {
        ...(dateFrom ? { gte: dateFrom } : {}),
        ...(dateTo ? { lte: dateTo } : {}),
      };
    }
    if (keyword) {
      where.OR = [
        { competition: { contains: keyword } },
        { homeTeam: { contains: keyword } },
        { homeTeamShort: { contains: keyword } },
        { awayTeam: { contains: keyword } },
        { awayTeamShort: { contains: keyword } },
        { venue: { contains: keyword } },
        { highlight: { contains: keyword } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.match.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ matchDate: 'desc' }, { matchTime: 'desc' }],
      }),
      this.prisma.match.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async findOne(id: number) {
    const match = await this.prisma.match.findUnique({ where: { id } });
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  async findByTeamName(name: string) {
    const items = await this.prisma.match.findMany({
      where: {
        OR: [
          { homeTeam: { contains: name } },
          { homeTeamShort: { contains: name } },
          { awayTeam: { contains: name } },
          { awayTeamShort: { contains: name } },
        ],
      },
      orderBy: { matchDate: 'desc' },
    });
    return { items, total: items.length };
  }

  async findByTeamId(teamId: number) {
    const items = await this.prisma.match.findMany({
      where: {
        OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
      },
      orderBy: { matchDate: 'desc' },
    });
    return { items, total: items.length };
  }
}
