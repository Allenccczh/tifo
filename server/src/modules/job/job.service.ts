import {checkRecruitment} from './recruitment';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { JobFilterDto } from './dto/job-filter.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { TeamMemberService } from '../team-member/team-member.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import type { Prisma } from '@prisma/client';
import type { Role } from '../../common/roles';
import { browseLocationWhere } from '../../common/utils/browse-region';
import { deadlineWhere, jobFilterWhere, publicAgentOrTeamJob, publicJob } from './job-publication';
import { finishProfileReview } from '../profile-review/profile-review-round';

const JOB_TEAM_SELECT = { id: true, userId: true, teamName: true, teamShortName: true, logoUrl:true, isVerified:true } as const;
const JOB_PUBLISHER = {
  team: { select: JOB_TEAM_SELECT },
  agent: { select: { id: true, userId: true, name: true } },
} as const;
const PUBLIC_JOB_OMIT = { publishedById: true } as const;

@Injectable()
export class JobService {
  constructor(
    private prisma: PrismaService,
    private teamMemberService: TeamMemberService,
    private contentSecurity: ContentSecurityService,
  ) {}

  private async assertJobOwner(userId: number, id: number, role?: Role | null) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: JOB_PUBLISHER,
    });
    if (!job || job.deletedAt) throw new NotFoundException('Job not found');
    const canManage = job.agentId != null
      ? role === 'agent' && job.agent?.userId === userId
      : role !== 'agent' && job.teamId != null
        && (job.team?.userId === userId || await this.teamMemberService.userCanManageTeam(userId, job.teamId));
    if (!canManage) {
      throw new ForbiddenException('Not authorized');
    }
    return job;
  }

  async findAll(filter: JobFilterDto, includeAgent = true) {
    const {
      page = 1,
      pageSize = 20,
      teamId,
      regions,
      province,
      city,
      ...filters
    } = filter;

    const where = {
      ...publicJob,
      AND: [includeAgent ? publicAgentOrTeamJob() : { agentId: null }, jobFilterWhere(filters), browseLocationWhere({ regions, province, city }, ['', null])],
      ...(teamId && { teamId }),
    };

    // Paginate the two partitions together so expired listings stay accessible at the end.
    const valid = deadlineWhere()
    const current = { ...where, AND: [...where.AND, valid] }
    const [total, active] = await Promise.all([
      this.prisma.job.count({where}), this.prisma.job.count({where:current}),
    ])
    const skip=(page-1)*pageSize
    const fetch=(criteria:Prisma.JobWhereInput,offset:number,take:number)=>this.prisma.job.findMany({
      where:criteria,omit:PUBLIC_JOB_OMIT,include:JOB_PUBLISHER,skip:offset,take,
      orderBy:[{createdAt:'desc'},{id:'desc'}],
    })
    const items=await fetch(current,skip,pageSize)
    if(total>active && items.length<pageSize){
      items.push(...await fetch({...where,NOT:valid},Math.max(0,skip-active),pageSize-items.length))
    }
    return { items, total, page, pageSize };
  }

  async findOne(id: number, includeAgent = true) {
    const where = { id, ...publicJob, AND: publicAgentOrTeamJob(), ...(!includeAgent && { agentId: null }) };
    const job = await this.prisma.job.findUnique({
      where,
      omit: PUBLIC_JOB_OMIT,
      include: {
        ...JOB_PUBLISHER,
        match: true,
      },
    });
    if (!job || job.deletedAt) throw new NotFoundException('Job not found');
    return job;
  }

  async findMine(userId: number, id: number, role?: Role | null) {
    return this.assertJobOwner(userId, id, role);
  }

  async create(userId: number, dto: CreateJobDto, role?: Role | null) {
    await this.contentSecurity.assertTextSafe(
      [dto.title, dto.requirements, dto.description, dto.recruitment && JSON.stringify(dto.recruitment)],
      userId,
    );
    const team = role === 'agent' ? null : await this.teamMemberService.resolveManageableTeam(userId, dto.teamId);
    if (role === 'agent' && dto.teamId != null) throw new BadRequestException('经纪招募以经纪身份发布');

    checkRecruitment(dto);
    if (dto.matchId) {
      const match = await this.prisma.match.findUnique({
        where: { id: dto.matchId },
      });
      if (!match) throw new BadRequestException('Match not found');
    }

    const data = {
        publishedById: dto.status === 'published' ? userId : undefined,
        title: dto.title,
        recruitment: dto.recruitment,
        positions: dto.positions,
        headcount: dto.headcount,
        salaryMin: dto.salaryMin,
        salaryMax: dto.salaryMax,
        salaryUnit: dto.salaryUnit,
        locationProvince: dto.locationProvince,
        locationCity: dto.locationCity,
        requirements: dto.requirements,
        description: dto.description,
        matchId: dto.matchId,
        deadline: dto.deadline ? new Date(dto.deadline) : undefined,
        status: dto.status ?? 'draft',
    };
    if (team) return this.prisma.job.create({ data: { ...data, teamId: team.id } });
    return this.prisma.$transaction(async (tx) => {
      const agent = await this.approvedAgent(tx, userId);
      return tx.job.create({ data: { ...data, agentId: agent.id } });
    });
  }

  async update(userId: number, id: number, dto: UpdateJobDto, role?: Role | null) {
    const job = await this.assertJobOwner(userId, id, role);
    checkRecruitment(dto,job);
    await this.contentSecurity.assertTextSafe(
      [dto.title, dto.requirements, dto.description, dto.recruitment && JSON.stringify(dto.recruitment)],
      userId,
    );
    // teamId / status are never mutated here — reassigning a job to another
    // team is a cross-tenant change, and status transitions go through close().
    const { teamId: _teamId, status: _status, ...rest } = dto;
    const data = { ...rest, deadline: dto.deadline ? new Date(dto.deadline) : dto.deadline === null ? null : undefined };
    if (!job.agentId) return this.prisma.job.update({ where: { id }, data });
    return this.prisma.$transaction(async (tx) => {
      await this.approvedAgent(tx, userId);
      const result = await tx.job.updateMany({ where: { id, deletedAt: null }, data });
      if (!result.count) throw new NotFoundException('Job not found');
      return tx.job.findUniqueOrThrow({ where: { id } });
    });
  }

  async close(userId: number, id: number, role?: Role | null) {
    await this.assertJobOwner(userId, id, role);

    return this.prisma.$transaction(async (tx) => {
      const job = await tx.job.update({ where: { id }, data: { status: 'closed' } });
      await finishProfileReview(tx, 'job', id, 'cancel');
      return job;
    });
  }

  async remove(userId: number, id: number, role?: Role | null) {
    await this.assertJobOwner(userId, id, role);

    await this.prisma.$transaction(async (tx) => {
      await tx.job.update({ where: { id }, data: { deletedAt: new Date() } });
      await finishProfileReview(tx, 'job', id, 'cancel');
    });
    return { id };
  }

  private async approvedAgent(tx: Prisma.TransactionClient, userId: number) {
    await tx.$queryRaw`SELECT id FROM agent_profile WHERE user_id = ${userId} FOR UPDATE`;
    const agent = await tx.agentProfile.findUnique({ where: { userId, auditStatus: 1 }, select: { id: true } });
    if (!agent) throw new ForbiddenException('经纪资料通过审核后即可提交招募');
    return agent;
  }

  async listByAgent(userId: number) {
    const agent = await this.prisma.agentProfile.findUnique({ where: { userId }, select: { id: true } });
    return agent ? this.listOwned({ agentId: agent.id }) : { items: [], total: 0 };
  }

  async listByTeam(userId: number, teamId?: number) {
    let team;
    try {
      team = await this.teamMemberService.resolveManageableTeam(userId, teamId);
    } catch {
      return { items: [], total: 0 };
    }
    return this.listOwned({ teamId: team.id });
  }

  private async listOwned(publisher: Prisma.JobWhereInput) {
    const items = await this.prisma.job.findMany({
      where: { ...publisher, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { applications: true } } },
    });

    const unreadGroups = await this.prisma.application.groupBy({
      by: ['jobId'],
      where: { jobId: { in: items.map((j) => j.id) }, viewedByTeam: false },
      _count: { _all: true },
    });
    const unreadByJob = new Map(
      unreadGroups.map((g) => [g.jobId, g._count._all]),
    );
    const withUnread = items.map((j) => ({
      ...j,
      unreadCount: unreadByJob.get(j.id) ?? 0,
    }));

    return { items: withUnread, total: withUnread.length };
  }
}
