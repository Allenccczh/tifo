import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import { SubmitSuggestionDto } from './dto/submit-suggestion.dto';
import { ListSuggestionDto } from './dto/list-suggestion.dto';
import {
  ApproveSuggestionDto,
  RejectSuggestionDto,
} from './dto/review-suggestion.dto';

/** Max suggestions a single user may submit per calendar day (anti-abuse). */
export const DAILY_SUBMIT_LIMIT = 10;

const normalize = (value: string) => value.trim().toLowerCase();

@Injectable()
export class CompetitionSuggestionService {
  constructor(
    private prisma: PrismaService,
    private contentSecurity: ContentSecurityService,
  ) {}

  // ============================================================
  // User-facing
  // ============================================================

  async submit(userId: number, dto: SubmitSuggestionDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('赛事名称不能为空');

    await this.contentSecurity.assertTextSafe(
      [name, dto.region, dto.note],
      userId,
    );

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todayCount = await this.prisma.competitionSuggestion.count({
      where: { userId, createdAt: { gte: startOfDay } },
    });
    if (todayCount >= DAILY_SUBMIT_LIMIT) {
      throw new BadRequestException('今日提交数量已达上限，请明天再来');
    }

    const existingPending = await this.prisma.competitionSuggestion.findFirst({
      where: { userId, name, status: 'pending' },
    });
    if (existingPending) {
      throw new BadRequestException('你已提交过该赛事，请耐心等待审核');
    }

    return this.prisma.competitionSuggestion.create({
      data: {
        userId,
        name,
        region: dto.region?.trim() || null,
        note: dto.note?.trim() || null,
      },
    });
  }

  async listMine(userId: number) {
    const items = await this.prisma.competitionSuggestion.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { competition: { select: { id: true, name: true } } },
    });
    return { items, total: items.length };
  }

  // ============================================================
  // Admin-facing
  // ============================================================

  /**
   * Paginated list for the admin review table. Each row is annotated with
   * `similarCompetitions` (existing dictionary entries whose name overlaps the
   * suggestion) so the reviewer can dedupe / merge instead of creating dupes.
   */
  async listForAdmin(dto: ListSuggestionDto) {
    const page = dto.page ?? 1;
    const pageSize = dto.pageSize ?? 20;
    const where = dto.status ? { status: dto.status } : { status: 'pending' };

    const [rows, total, competitions] = await Promise.all([
      this.prisma.competitionSuggestion.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: { select: { id: true, nickname: true, phone: true } },
          competition: { select: { id: true, name: true } },
          reviewer: { select: { id: true, nickname: true } },
        },
      }),
      this.prisma.competitionSuggestion.count({ where }),
      this.prisma.competition.findMany({ select: { id: true, name: true } }),
    ]);

    const items = rows.map((row) => {
      const key = normalize(row.name);
      const similarCompetitions = competitions.filter((c) => {
        const cn = normalize(c.name);
        return cn === key || cn.includes(key) || key.includes(cn);
      });
      return {
        ...row,
        similarCompetitions,
        hasExactMatch: similarCompetitions.some(
          (c) => normalize(c.name) === key,
        ),
      };
    });

    return { items, total, page, pageSize };
  }

  async approve(operatorId: number, id: number, dto: ApproveSuggestionDto) {
    const suggestion = await this.prisma.competitionSuggestion.findUnique({
      where: { id },
    });
    if (!suggestion) throw new NotFoundException('赛事建议不存在');
    if (suggestion.status !== 'pending') {
      throw new BadRequestException('该建议已处理');
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.prisma.$transaction(async (tx: any) => {
      let competitionId: number;

      if (dto.mode === 'merge') {
        if (!dto.competitionId) {
          throw new BadRequestException('请选择要归并的赛事');
        }
        const competition = await tx.competition.findUnique({
          where: { id: dto.competitionId },
        });
        if (!competition) throw new NotFoundException('目标赛事不存在');
        competitionId = competition.id;
      } else {
        const name = (dto.name ?? suggestion.name).trim();
        if (!name) throw new BadRequestException('赛事名称不能为空');
        if (!dto.type || !dto.level) {
          throw new BadRequestException('新建赛事需要类型与级别');
        }
        const duplicate = await tx.competition.findFirst({
          where: { name, type: dto.type },
        });
        if (duplicate) {
          throw new BadRequestException(
            `赛事「${name}」已存在，请改用归并`,
          );
        }
        const created = await tx.competition.create({
          data: {
            name,
            type: dto.type,
            level: dto.level,
            parentId: dto.parentId ?? null,
            sortOrder: dto.sortOrder ?? 0,
          },
        });
        competitionId = created.id;
        await tx.auditLog.create({
          data: {
            operatorId,
            targetType: 'competition',
            targetId: created.id,
            action: 'create',
            afterData: created as any,
          },
        });
      }

      const updated = await tx.competitionSuggestion.update({
        where: { id },
        data: {
          status: 'approved',
          competitionId,
          reviewerId: operatorId,
          reviewNote: dto.reviewNote?.trim() || null,
          reviewedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'comp_suggestion',
          targetId: id,
          action: 'approve',
          beforeData: { status: suggestion.status } as any,
          afterData: { status: 'approved', competitionId } as any,
        },
      });
      return updated;
    });
  }

  async reject(operatorId: number, id: number, dto: RejectSuggestionDto) {
    const suggestion = await this.prisma.competitionSuggestion.findUnique({
      where: { id },
    });
    if (!suggestion) throw new NotFoundException('赛事建议不存在');
    if (suggestion.status !== 'pending') {
      throw new BadRequestException('该建议已处理');
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.prisma.$transaction(async (tx: any) => {
      const updated = await tx.competitionSuggestion.update({
        where: { id },
        data: {
          status: 'rejected',
          reviewerId: operatorId,
          reviewNote: dto.reviewNote?.trim() || null,
          reviewedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          operatorId,
          targetType: 'comp_suggestion',
          targetId: id,
          action: 'reject',
          beforeData: { status: suggestion.status } as any,
          afterData: { status: 'rejected' } as any,
        },
      });
      return updated;
    });
  }
}
