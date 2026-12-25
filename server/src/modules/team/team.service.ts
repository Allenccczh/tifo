import { PUBLIC_TEAM_WHERE, profileForUser, profileReviewWhere, profileReviewData } from '../../common/utils/profile-visibility';
import { finishProfileReview, openProfileReview } from '../profile-review/profile-review-round';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { TeamFilterDto } from './dto/team-filter.dto';
import { PaginatedResult } from '../../common/types/paginated-result.type';
import { USER_AVATAR_SELECT } from '../../common/types/user-avatar.select';
import { refreshProfileScore } from '../../common/utils/profile-score';
import { discoveryRankGroups, rankedProfilePage } from '../../common/utils/discovery-ranking';
import { browseLocationWhere } from '../../common/utils/browse-region';
import { recordReferralCompletion } from '../referral/referral-completion';
import { agentCardFields, buildAgentBrowseWhere } from '../agent/agent.service';
import type { DiscoveryQueryDto } from './dto/discovery-query.dto';
import { Prisma } from '@prisma/client';

/** Business-entity registration subject, merged from the legacy `hasBusinessEntity` boolean. */
const BUSINESS_ENTITY_TYPE = '工商主体';

function teamBrowseConditions({ province, city, registrationTypes, keyword }: DiscoveryQueryDto) {
  const conditions: Prisma.TeamProfileWhereInput[] = [PUBLIC_TEAM_WHERE];
  if (province) conditions.push({ locationProvince: province });
  if (city) conditions.push({ locationCity: city });
  if (registrationTypes?.length) {
    conditions.push({
      OR: registrationTypes.flatMap((type) => [
        { registrationTypes: { array_contains: type } },
        ...(type === BUSINESS_ENTITY_TYPE ? [{ hasBusinessEntity: true }] : []),
      ]),
    });
  }
  const name = keyword?.trim();
  if (name) {
    const contains = { contains: name };
    conditions.push({ OR: [{ teamName: contains }, { teamShortName: contains }, { homeStadium: contains }] });
  }
  return conditions;
}

const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.TeamProfileOrderByWithRelationInput[];
const DISCOVERY_CATEGORIES = ['team', 'company', 'individual'] as const;
const publicTeamOmit = { wechatId: true } as const;
const teamCardFields = {
  id: true, teamName: true, teamShortName: true, logoUrl: true, isVerified: true,
  locationProvince: true, locationCity: true, competitionName: true, homeStadium: true,
  registrationTypes: true, hasBusinessEntity: true, createdAt: true,
} satisfies Prisma.TeamProfileSelect;

function parseDiscoveryCursor(value?: string) {
  if (value === undefined) return;
  const invalid = () => new BadRequestException('无效的发现列表游标');
  const parts = /^(?:(v[23]):(-?\d{1,15}):([0-4]):)?(-?\d{1,15}):([1-9]\d{0,9}):(team|company|individual|agent)$/.exec(value);
  if (!parts) throw invalid();
  const [, version, rawAsOf, rawRank, time, rawId, kind] = parts;
  if (version === 'v3' ? kind === 'agent' : kind === 'company' || kind === 'individual') throw invalid();
  const createdAt = new Date(Number(time));
  const asOf = rawAsOf ? new Date(Number(rawAsOf)) : undefined;
  const id = Number(rawId);
  const validDate = (date: Date) => date.getUTCFullYear() >= 1000 && date.getUTCFullYear() <= 9999;
  // Leave room for the 72-hour cutoff and the next Beijing midnight.
  const validClock = !asOf || (+asOf >= Date.UTC(1000, 0, 4) && +asOf < Date.UTC(9999, 11, 31));
  if (!validDate(createdAt) || !validClock || id > 0xffffffff) throw invalid();
  return { createdAt, id, kind, asOf, rank: Number(rawRank ?? 0), version };
}

function afterDiscoveryCursor(cursor: ReturnType<typeof parseDiscoveryCursor>, type: 'team' | 'agent') {
  if (!cursor) return {};
  const { createdAt, id } = cursor;
  // Mixed-order cursors put a team first when a team and an agent have the same time and ID.
  const includeSameId = cursor.kind === 'team' && type === 'agent';
  return { OR: [
    { createdAt: { lt: createdAt } },
    { createdAt, id: includeSameId ? { lte: id } : { lt: id } },
  ] };
}

@Injectable()
export class TeamService {
  constructor(
    private prisma: PrismaService,
    private contentSecurity: ContentSecurityService,
  ) {}

  /** Screen all user-authored free-text on a team profile before persisting. */
  private async screenTeamText(dto: CreateTeamDto, userId: number) {
    await this.contentSecurity.assertTextSafe(
      [
        dto.teamName,
        dto.teamShortName,
        dto.homeStadium,
        dto.customCompetition,
        dto.competitionName,
        dto.description,
        dto.wechatId,
        ...(dto.formerNames ?? []),
      ],
      userId,
    );
  }

  async create(userId: number, dto: CreateTeamDto) {
    await this.screenTeamText(dto, userId);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.prisma.$transaction(async (tx: any) => {
      const team = await tx.teamProfile.create({
        data: {
          userId,
          teamName: dto.teamName,
          teamShortName: dto.teamShortName,
          formerNames: dto.formerNames ?? undefined,
          logoUrl: dto.logoUrl,
          foundedYear: dto.foundedYear,
          homeStadium: dto.homeStadium,
          locationProvince: dto.locationProvince ?? '',
          locationCity: dto.locationCity,
          locationDistrict: dto.locationDistrict,
          locationStreet: dto.locationStreet,
          registrationTypes: dto.registrationTypes ?? [],
          hasBusinessEntity: dto.hasBusinessEntity,
          businessLicenseUrl: dto.businessLicenseUrl,
          competitions: dto.competitions ?? [],
          customCompetition: dto.customCompetition,
          competitionLocationProvince: dto.competitionLocationProvince,
          competitionLocationCity: dto.competitionLocationCity,
          competitionName: dto.competitionName,
          description: dto.description,
          wechatId: dto.wechatId,
          socialQrUrl: dto.socialQrUrl,
          galleryUrls: dto.galleryUrls ?? undefined,
          trophyWallUrls: dto.trophyWallUrls ?? undefined,
          auditStatus: 0,
        },
      });

      // Grant the 'team' role.
      await tx.userRole.upsert({
        where: { userId_role: { userId, role: 'team' } },
        create: { userId, role: 'team' },
        update: {},
      });

      // If the user had no active role yet, point them at the new one.
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (user && user.userType === 0) {
        await tx.user.update({ where: { id: userId }, data: { userType: 2 } });
      }

      await recordReferralCompletion(tx, userId);
      const profileScore = await refreshProfileScore(tx, 'team', team.id);
      return profileForUser({ ...team, profileScore });
    });
  }

  async findMyProfile(userId: number) {
    const profile = await this.prisma.teamProfile.findUnique({
      where: { userId },
      include: { user: { select: USER_AVATAR_SELECT } },
    });
    if (!profile) throw new NotFoundException('Team profile not found');
    return profileForUser(profile);
  }

  async saveMyProfile(userId: number, dto: CreateTeamDto) {
    const existing = await this.prisma.teamProfile.findUnique({ where: { userId }, select: { id: true } });
    if (existing) return this.updateMyProfile(userId, dto, false);
    return this.create(userId, dto).catch((error) => {
      if (error?.code === 'P2002') throw new ConflictException('球队资料已创建，请重试');
      throw error;
    });
  }

  async updateMyProfile(userId: number, dto: CreateTeamDto, submitForReview = true) {
    const existing = await this.prisma.teamProfile.findUnique({
      where: { userId },
    });
    if (!existing) throw new NotFoundException('Team profile not found');

    await this.screenTeamText(dto, userId);
    const regionChanged = (dto.locationProvince !== undefined && dto.locationProvince !== existing.locationProvince)
      || (dto.locationCity !== undefined && dto.locationCity !== existing.locationCity);
    const { locationDistrict = regionChanged ? null : undefined, locationStreet = regionChanged ? null : undefined } = dto;

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.teamProfile.updateMany({
        where: { id: existing.id, ...profileReviewWhere(existing) },
        data: {
          teamName: dto.teamName,
          teamShortName: dto.teamShortName,
          formerNames: dto.formerNames ?? undefined,
          logoUrl: dto.logoUrl,
          foundedYear: dto.foundedYear,
          homeStadium: dto.homeStadium,
          locationProvince: dto.locationProvince,
          locationCity: dto.locationCity,
          locationDistrict,
          locationStreet,
          registrationTypes: dto.registrationTypes,
          hasBusinessEntity: dto.hasBusinessEntity,
          businessLicenseUrl: dto.businessLicenseUrl,
          competitions: dto.competitions,
          customCompetition: dto.customCompetition,
          competitionLocationProvince: dto.competitionLocationProvince,
          competitionLocationCity: dto.competitionLocationCity,
          competitionName: dto.competitionName,
          description: dto.description,
          wechatId: dto.wechatId,
          socialQrUrl: dto.socialQrUrl,
          galleryUrls: dto.galleryUrls ?? undefined,
          trophyWallUrls: dto.trophyWallUrls ?? undefined,
          // The app saves before submitting. Never publish edits under the previous approval.
          ...(submitForReview || existing.auditStatus === PUBLIC_TEAM_WHERE.auditStatus
            ? profileReviewData(existing, true) : {}),
        },
      });
      if (!result.count) throw new ConflictException('资料状态已更新，请刷新后重试');
      await refreshProfileScore(tx, 'team', existing.id);
      return profileForUser((await tx.teamProfile.findUnique({ where: { id: existing.id } }))!);
    });
  }

  async submitForReview(userId: number) {
    const profile = await this.prisma.teamProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('请先填写球队信息');
    if (!profile.teamName.trim()) throw new BadRequestException('请先完成必填信息：球队名称');
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.teamProfile.updateMany({
        where: { userId, ...profileReviewWhere(profile) },
        data: profileReviewData(profile, true),
      });
      if (!updated.count) throw new ConflictException('资料状态已更新，请刷新后重试');
      await openProfileReview(tx, 'team', profile.id, userId);
    });
  }

  async cancelReview(userId: number) {
    const profile = await this.prisma.teamProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('请先创建球队资料');
    if (profile.auditStatus === 1) throw new BadRequestException('已认证的资料不能取消');
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.teamProfile.updateMany({
        where: { userId, ...profileReviewWhere(profile) },
        data: profileReviewData(profile, false),
      });
      if (!updated.count) throw new ConflictException('资料状态已更新，请刷新后重试');
      await finishProfileReview(tx, 'team', profile.id, 'cancel');
    });
  }

  /** Parse a `competitions` JSON column that may arrive as an array or a string. */
  private parseCompetitions(value: unknown): (number | string)[] {
    if (Array.isArray(value)) return value as (number | string)[];
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  /**
   * Resolve each team's `competitions` IDs into a `competitionNames` string list
   * using the Competition dictionary, so clients can display names instead of IDs.
   * Unknown/legacy values are passed through as-is.
   */
  private async attachCompetitionNames<T extends { competitions?: unknown }>(
    teams: T[],
  ): Promise<(T & { competitionNames: string[] })[]> {
    const ids = new Set<number>();
    for (const team of teams) {
      for (const c of this.parseCompetitions(team.competitions)) {
        if (typeof c === 'number') ids.add(c);
      }
    }

    const nameById = new Map<number, string>();
    if (ids.size) {
      const rows = await this.prisma.competition.findMany({
        where: { id: { in: [...ids] } },
        select: { id: true, name: true },
      });
      for (const row of rows) nameById.set(row.id, row.name);
    }

    return teams.map((team) => ({
      ...team,
      competitionNames: this.parseCompetitions(team.competitions).map((c) =>
        typeof c === 'number' ? (nameById.get(c) ?? String(c)) : String(c),
      ),
    }));
  }

  async findAll(filterDto: TeamFilterDto): Promise<PaginatedResult<any>> {
    const { page = 1, pageSize = 20 } = filterDto;
    const registrationTypes = filterDto.registrationTypes?.length
      ? filterDto.registrationTypes
      : filterDto.registrationType
        ? [filterDto.registrationType]
        : [];
    const competitions = filterDto.competitions?.length
      ? filterDto.competitions
      : filterDto.competition
        ? [Number(filterDto.competition)]
        : [];

    const where = { AND: teamBrowseConditions({ ...filterDto, registrationTypes }) };
    if (filterDto.district) where.AND.push({ locationDistrict: filterDto.district });
    if (filterDto.hasBusinessEntity !== undefined) {
      where.AND.push({ hasBusinessEntity: filterDto.hasBusinessEntity });
    }
    if (competitions.length) {
      // Expand selected parents to include their children so picking a parent
      // (used as a grouping hashtag) matches teams tagged with any child competition.
      const children = await this.prisma.competition.findMany({
        where: { parentId: { in: competitions } },
        select: { id: true },
      });
      const competitionIds = [
        ...new Set([...competitions, ...children.map((child) => child.id)]),
      ];
      where.AND.push({
        OR: competitionIds.map((competition) => ({ competitions: { array_contains: competition } })),
      });
    }
    const { items, total } = await this.prisma.$transaction(tx => rankedProfilePage(page, pageSize,
      rank => tx.teamProfile.count({ where: { ...where, AND: [...where.AND, rank] } }),
      (rank, skip, take) => tx.teamProfile.findMany({
        where: { ...where, AND: [...where.AND, rank] },
        omit: publicTeamOmit,
        include: { user: { select: USER_AVATAR_SELECT } },
        skip, take, orderBy: NEWEST_FIRST,
      }),
    ), { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    return { items: (await this.attachCompetitionNames(items)).map(profileForUser), total, page, pageSize };
  }

  async findDiscovery(query: DiscoveryQueryDto, now = new Date()) {
    const { pageSize = 20, registrationTypes = [], agentSubjectTypes = [], keyword } = query;
    const cursor = parseDiscoveryCursor(query.cursor);
    const filterBySubject = registrationTypes.length + agentSubjectTypes.length > 0;
    const teamWhere = [...teamBrowseConditions({ keyword, registrationTypes }), browseLocationWhere(query, ['', null])];
    const agentWhere = buildAgentBrowseWhere({ keyword }, agentSubjectTypes);
    const asOf = cursor?.asOf ?? now;
    const grouped = !cursor || cursor.version === 'v3';
    const unranked = cursor && !cursor.version;
    const ranks = unranked ? [{}] : discoveryRankGroups(asOf);
    const categories = grouped ? DISCOVERY_CATEGORIES : ['mixed'] as const;
    const buckets = categories.flatMap(category => ranks.map((where, rank) => ({ category, where, rank })));
    const start = cursor ? buckets.findIndex(({ category, rank }) =>
      rank === cursor.rank && category === (grouped ? cursor.kind : 'mixed')) : 0;

    return this.prisma.$transaction(async (tx) => {
      const fetchBucket = async (index: number, take: number) => {
        const { category, where } = buckets[index];
        const position = index === start ? cursor : undefined;
        const includeTeams = category === 'mixed' || category === 'team';
        const includeAgents = category === 'mixed'
          ? !filterBySubject || agentSubjectTypes.length > 0
          : category !== 'team' && (!filterBySubject || agentSubjectTypes.includes(category));
        const [teams, agents] = await Promise.all([
          includeTeams && (!filterBySubject || registrationTypes.length > 0) ? tx.teamProfile.findMany({
            where: { AND: [...teamWhere, where, afterDiscoveryCursor(position, 'team')] },
            select: teamCardFields, orderBy: NEWEST_FIRST, take,
          }) : [],
          includeAgents ? tx.agentProfile.findMany({
            where: {
              ...agentWhere,
              ...(category !== 'mixed' && { subjectType: category }),
              AND: [browseLocationWhere(query, ['']), where, afterDiscoveryCursor(position, 'agent')],
            },
            select: { ...agentCardFields, createdAt: true }, orderBy: NEWEST_FIRST, take,
          }) : [],
        ]);
        const cards = [
          ...teams.map((profile) => ({ type: 'team' as const, profile })),
          ...agents.map((profile) => ({ type: 'agent' as const, profile })),
        ];
        if (category !== 'mixed') return cards;
        return cards.sort((a, b) => +b.profile.createdAt - +a.profile.createdAt || b.profile.id - a.profile.id
          || Number(a.type === 'agent') - Number(b.type === 'agent')).slice(0, take);
      };

      const items: Awaited<ReturnType<typeof fetchBucket>> = [];
      let lastBucket = buckets[start];
      for (let index = start; index < buckets.length; index++) {
        const group = await fetchBucket(index, pageSize + 1 - items.length);
        if (group.length && items.length < pageSize) lastBucket = buckets[index];
        items.push(...group);
        if (items.length > pageSize) {
          items.pop();
          const last = items[items.length - 1];
          const kind = lastBucket.category === 'mixed' ? last.type : lastBucket.category;
          const position = `${+last.profile.createdAt}:${last.profile.id}:${kind}`;
          const version = grouped ? 'v3' : 'v2';
          return { items, nextCursor: unranked ? position : `${version}:${+asOf}:${lastBucket.rank}:${position}` };
        }
      }
      return { items, nextCursor: null };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async getTeamIdByUser(userId: number) {
    const team = await this.prisma.teamProfile.findUnique({ where: { userId, ...PUBLIC_TEAM_WHERE } });
    return { id: team?.id ?? null };
  }

  async findOne(id: number, userId?: number) {
    const profile = await this.prisma.teamProfile.findUnique({
      where: { id },
      omit: publicTeamOmit,
      include: { user: { select: USER_AVATAR_SELECT } },
    });
    if (!profile) throw new NotFoundException('Team not found');

    if (profile.auditStatus !== PUBLIC_TEAM_WHERE.auditStatus && profile.userId !== userId) {
      throw new ForbiddenException('Profile not accessible');
    }

    const [withNames] = await this.attachCompetitionNames([profile]);
    return profileForUser(withNames);
  }
}
