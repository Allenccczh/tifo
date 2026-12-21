import { Test } from '@nestjs/testing';
import { JobService } from './job.service';
import { PrismaService } from '../../prisma/prisma.service';
import { TeamMemberService } from '../team-member/team-member.service';
import { ContentSecurityService } from '../content-security/content-security.service';

describe('JobService', () => {
  let service: JobService;
  const prisma = {
    $transaction: jest.fn(),
    profileReview: { updateMany: jest.fn() },
    job: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    teamProfile: {
      findUnique: jest.fn(),
    },
    application: {
      groupBy: jest.fn(),
    },
  };
  const teamMemberService = {
    resolveManageableTeam: jest.fn(),
    userCanManageTeam: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((fn) => fn(prisma));
    teamMemberService.userCanManageTeam.mockResolvedValue(false);
    const mod = await Test.createTestingModule({
      providers: [
        JobService,
        { provide: PrismaService, useValue: prisma },
        { provide: TeamMemberService, useValue: teamMemberService },
        {
          provide: ContentSecurityService,
          useValue: { assertTextSafe: jest.fn(), assertImageSafe: jest.fn() },
        },
      ],
    }).compile();
    service = mod.get(JobService);
  });

  describe('findOne', () => {
    it('returns only public team metadata in job details', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 11, team: { id: 2, userId: 7, teamName: '测试球队', teamShortName: null } });
      const result = await service.findOne(11);
      expect(prisma.job.findUnique).toHaveBeenCalledWith({
        where: { id: 11, status:'published',auditStatus:1,deletedAt:null, AND: expect.objectContaining({ OR: expect.any(Array) }) },
        omit: { publishedById: true },
        include: { team: { select: { id: true, userId: true, teamName: true, teamShortName: true, logoUrl:true, isVerified:true } }, agent: { select: { id: true, userId: true, name: true } }, match: true },
      });
      expect(result.team).not.toHaveProperty('takedownReviewPending');
      expect(result.team).not.toHaveProperty('auditStatus');
      expect(result.team).not.toHaveProperty('rejectReason');
    });
  });

  describe('findAll', () => {
    it('returns only published + approved jobs for public listing', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(0);

      await service.findAll({});

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          omit: { publishedById: true },
          where: expect.objectContaining({
            status: 'published',
            auditStatus: 1,
          }),
        }),
      );
    });

    it('applies keyword OR across title, description, team name', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(0);

      await service.findAll({ keyword: '中场' });

      const call = prisma.job.findMany.mock.calls[0][0];
      expect(call.where.AND[1].OR).toEqual(
        expect.arrayContaining([
          { title: { contains: '中场' } },
          { description: { contains: '中场' } },
          { team: { teamName: { contains: '中场' } } },
          { agent: { name: { contains: '中场' } } },
        ]),
      );
    });

    it('filters by positionIds via positions JSON array_contains', async () => {
      prisma.job.findMany.mockResolvedValue([]);
      prisma.job.count.mockResolvedValue(0);

      await service.findAll({ positionIds: [3, 5] });

      const call = prisma.job.findMany.mock.calls[0][0];
      expect(call.where.AND[1].AND[0].OR[0].recruitment).toEqual({path:'$.anyPosition',equals:true});
      expect(call.where.AND[1].AND[0].OR[1].AND).toEqual(
        expect.arrayContaining([
          { positions: { array_contains: 3 } },
          { positions: { array_contains: 5 } },
        ]),
      );
    });
  });

  describe('findOne', () => {
    it('throws when job not found', async () => {
      prisma.job.findUnique.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow('Job not found');
    });
  });

  describe('update', () => {
    it('rejects when user is not the team owner', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, teamId: 7, team: { userId: 99 } });
      await expect(service.update(42, 1, { title: 'x' } as any)).rejects.toThrow('Not authorized');
    });

    it('throws when job not found', async () => {
      prisma.job.findUnique.mockResolvedValue(null);
      await expect(service.update(42, 1, { title: 'x' } as any)).rejects.toThrow('Job not found');
    });

    it('converts deadline string to Date on update', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, teamId: 7, team: { userId: 42 } });
      prisma.job.update.mockResolvedValue({ id: 1 });

      await service.update(42, 1, { deadline: '2026-06-30' } as any);

      const call = prisma.job.update.mock.calls[0][0];
      expect(call.data.deadline).toBeInstanceOf(Date);
    });

    it('never mutates teamId or status (prevents cross-tenant reassign / republish)', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, teamId: 7, team: { userId: 42 } });
      prisma.job.update.mockResolvedValue({ id: 1 });

      await service.update(42, 1, { title: 'x', teamId: 999, status: 'published' } as any);

      const call = prisma.job.update.mock.calls[0][0];
      expect(call.data.title).toBe('x');
      expect(call.data.teamId).toBeUndefined();
      expect(call.data.status).toBeUndefined();
    });
  });

  describe('create', () => {
    it('persists job with teamId and default status=draft', async () => {
      teamMemberService.resolveManageableTeam.mockResolvedValue({ id: 7, userId: 42 });
      prisma.job.create.mockResolvedValue({ id: 1 });

      await service.create(42, {
        title: 'test',
        positions: [1],
        headcount: 2,
      } as any);

      expect(prisma.job.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            teamId: 7,
            title: 'test',
            status: 'draft',
          }),
        }),
      );
    });

    it('throws when user has no team profile', async () => {
      teamMemberService.resolveManageableTeam.mockRejectedValue(new Error('Team profile required'));
      await expect(
        service.create(42, { title: 't', positions: [], headcount: 1 } as any),
      ).rejects.toThrow('Team profile required');
    });
  });

  describe('close', () => {
    it('sets status=closed for the team owner', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, teamId: 7, team: { userId: 42 } });
      prisma.job.update.mockResolvedValue({ id: 1, status: 'closed' });

      await service.close(42, 1);

      expect(prisma.job.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { status: 'closed' },
      });
    });

    it('rejects when user is not the team owner', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, teamId: 7, team: { userId: 99 } });
      await expect(service.close(42, 1)).rejects.toThrow('Not authorized');
    });
  });

  describe('remove', () => {
    it('soft deletes by setting deletedAt for the team owner', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, teamId: 7, team: { userId: 42 } });
      prisma.job.update.mockResolvedValue({ id: 1 });

      const result = await service.remove(42, 1);

      const call = prisma.job.update.mock.calls[0][0];
      expect(call.where).toEqual({ id: 1 });
      expect(call.data.deletedAt).toBeInstanceOf(Date);
      expect(result).toEqual({ id: 1 });
    });

    it('rejects when user is not the team owner', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, teamId: 7, team: { userId: 99 } });
      await expect(service.remove(42, 1)).rejects.toThrow('Not authorized');
    });

    it('throws when the job is already deleted', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 1, deletedAt: new Date(), team: { userId: 42 } });
      await expect(service.remove(42, 1)).rejects.toThrow('Job not found');
    });
  });

  describe('listByTeam', () => {
    it('returns empty shape when user has no team profile', async () => {
      teamMemberService.resolveManageableTeam.mockRejectedValue(new Error('Team profile required'));

      const result = await service.listByTeam(42);

      expect(result).toEqual({ items: [], total: 0 });
      expect(prisma.job.findMany).not.toHaveBeenCalled();
    });

    it('returns team jobs ordered by createdAt desc with unread counts', async () => {
      teamMemberService.resolveManageableTeam.mockResolvedValue({ id: 7, userId: 42 });
      prisma.job.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
      prisma.application.groupBy.mockResolvedValue([{ jobId: 1, _count: { _all: 3 } }]);

      const result = await service.listByTeam(42);

      expect(prisma.job.findMany).toHaveBeenCalledWith({
        where: { teamId: 7, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { applications: true } } },
      });
      expect(result).toEqual({
        items: [
          { id: 1, unreadCount: 3 },
          { id: 2, unreadCount: 0 },
        ],
        total: 2,
      });
    });
  });
});
