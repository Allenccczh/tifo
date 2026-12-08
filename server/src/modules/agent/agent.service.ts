import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { profileForUser, profileReviewData, profileReviewWhere } from '../../common/utils/profile-visibility';
import { calcAgentProfileScore } from '../../common/utils/profile-score';
import { ContentSecurityService } from '../content-security/content-security.service';
import { finishProfileReview, openProfileReview } from '../profile-review/profile-review-round';
import type { AgentQueryDto, AgentSubject, SubmitAgentDto } from './agent.dto';

export const agentCardFields = {
  id: true, name: true, subjectType: true, locationProvince: true, locationCity: true, isVerified: true,
  user: { select: { avatarUrl: true } },
} as const;

export function buildAgentBrowseWhere({ keyword, province, city }: Pick<AgentQueryDto, 'keyword' | 'province' | 'city'>, subjectTypes: AgentSubject[] = []) {
  const name = keyword?.trim();
  return {
    auditStatus: 1,
    ...(name && { name: { contains: name } }),
    ...(province && { locationProvince: province }),
    ...(city && { locationCity: city }),
    ...(subjectTypes.length && { subjectType: { in: subjectTypes } }),
  };
}

@Injectable()
export class AgentService {
  constructor(private readonly db: PrismaService, private readonly moderation: ContentSecurityService) {}

  async list({ page, pageSize, subjectType, ...filters }: AgentQueryDto) {
    const where = buildAgentBrowseWhere(filters, subjectType ? [subjectType] : []);
    const [items, total] = await this.db.$transaction([
      this.db.agentProfile.findMany({
        where, select: agentCardFields, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize, take: pageSize,
      }),
      this.db.agentProfile.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async detail(id: number) {
    const profile = await this.db.agentProfile.findUnique({
      where: { id, auditStatus: 1 },
      select: {
        ...agentCardFields, nationality: true, gender: true, foundedYear: true,
        resources: true, description: true, socialQrUrl: true, galleryUrls: true,
      },
    });
    if (!profile) throw new NotFoundException('经纪资料不可查看');
    return profile;
  }

  async own(userId: number) {
    const profile = await this.db.agentProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('请先填写经纪资料');
    return profileForUser(profile);
  }

  async submit(userId: number, dto: SubmitAgentDto) {
    const company = dto.subjectType === 'company';
    const name = dto.name.trim();
    const locationProvince = dto.locationProvince.trim();
    const locationCity = dto.locationCity.trim();
    if (!name || !locationProvince || !locationCity) throw new BadRequestException('请填写名称和所在地');

    if (company && dto.foundedYear && dto.foundedYear > new Date().getFullYear()) {
      throw new BadRequestException('请填写有效的成立年份');
    }
    const proofFileId = company ? dto.proofFileId ?? null : null;
    if (company && (!proofFileId || !await this.db.agentProof.findFirst({
      where: { id: proofFileId, userId }, select: { id: true },
    }))) throw new BadRequestException('请上传公司的证明图片');

    const urls = [...new Set([dto.socialQrUrl, ...dto.galleryUrls].filter((url): url is string => !!url))];
    if (urls.length && await this.db.fileRecord.count({
      where: { userId, fileUrl: { in: urls, startsWith: '/uploads/' } },
    }) !== urls.length) throw new BadRequestException('请使用本人上传的图片');

    const resources = dto.resources.map((value) => value.trim()).filter(Boolean);
    const data = {
      subjectType: dto.subjectType, name, locationProvince, locationCity, resources,
      nationality: company ? null : dto.nationality?.trim() || null,
      gender: company ? null : dto.gender ?? null,
      foundedYear: company ? dto.foundedYear ?? null : null,
      description: dto.description?.trim() || null,
      socialQrUrl: dto.socialQrUrl || null, galleryUrls: dto.galleryUrls, proofFileId,
    };
    const profileScore = calcAgentProfileScore(data);
    await this.moderation.assertTextSafe([name, data.nationality, data.description, ...resources], userId);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM user WHERE id = ${userId} FOR UPDATE`;
      const previous = await tx.agentProfile.findUnique({ where: { userId } });
      if (previous) {
        const saved = await tx.agentProfile.updateMany({
          where: { id: previous.id, ...profileReviewWhere(previous) },
          data: { ...data, profileScore, ...profileReviewData(previous, true) },
        });
        if (!saved.count) throw new ConflictException('资料状态已更新，请重试');
      } else {
        await tx.agentProfile.create({ data: { ...data, userId, profileScore } });
      }
      await tx.userRole.upsert({ where: { userId_role: { userId, role: 'agent' } }, create: { userId, role: 'agent' }, update: {} });
      const profile = await tx.agentProfile.findUniqueOrThrow({ where: { userId } });
      await openProfileReview(tx, 'agent', profile.id, userId);
      return profileForUser(profile);
    });
  }

  async cancel(userId: number) {
    const profile = await this.db.agentProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('请先填写经纪资料');
    if (profile.auditStatus !== 0 && !profile.takedownReviewPending) {
      throw new BadRequestException('只有待审核的资料可以取消');
    }
    await this.db.$transaction(async (tx) => {
      const result = await tx.agentProfile.updateMany({
        where: { id: profile.id, ...profileReviewWhere(profile) }, data: profileReviewData(profile, false),
      });
      if (!result.count) throw new ConflictException('资料状态已更新，请刷新后重试');
      await finishProfileReview(tx, 'agent', profile.id, 'cancel');
    });
    return { ok: true };
  }
}
