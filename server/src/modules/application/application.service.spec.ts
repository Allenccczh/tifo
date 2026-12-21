import { Test } from '@nestjs/testing';
import { ApplicationService } from './application.service';
import { PrismaService } from '../../prisma/prisma.service';
import { TeamMemberService } from '../team-member/team-member.service';

describe('ApplicationService', () => {
  let service: ApplicationService;
  const prisma = {
    application: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    playerProfile: { findUnique: jest.fn() },
    teamProfile: { findUnique: jest.fn() },
    job: { findUnique: jest.fn() },
    message: { findFirst: jest.fn() },
  };
  const teamMemberService = { userCanManageTeam: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        ApplicationService,
        { provide: PrismaService, useValue: prisma },
        { provide: TeamMemberService, useValue: teamMemberService },
      ],
    }).compile();
    service = mod.get(ApplicationService);
  });

  describe('create', () => {
    it('checks the role conversation and requires a resume message before associating an application', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 51 });
      const dto = { teamId: 3, resumeType: 'profile_link', conversationId: 'C2Cv2_42_player_51_team' } as any;
      await expect(service.create(42, dto, 'team')).rejects.toThrow('投递会话');
      await expect(service.create(42, { ...dto, conversationId: 'C2Cv2_42_player_51_player' }, 'player')).rejects.toThrow('投递会话');
      prisma.message.findFirst.mockResolvedValue(null);
      await expect(service.create(42, dto, 'player')).rejects.toThrow('先发送');
      prisma.message.findFirst.mockResolvedValue({ id: 9 });
      await service.create(42, dto, 'player');
      expect(prisma.application.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ conversationId: dto.conversationId }) }));
    });
    it('looks up caller player profile + records application', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.application.create.mockResolvedValue({ id: 1 });

      await service.create(42, { teamId: 3, resumeType: 'profile_link' } as any);

      expect(prisma.application.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            playerId: 7,
            teamId: 3,
            jobId: undefined,
            resumeType: 'profile_link',
          }),
        }),
      );
    });

    it('rejects when caller has no player profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      await expect(
        service.create(42, { teamId: 3, resumeType: 'profile_link' } as any),
      ).rejects.toThrow('Player profile required');
    });

    it('rejects when target team does not exist', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      await expect(
        service.create(42, { teamId: 999, resumeType: 'profile_link' } as any),
      ).rejects.toThrow('Team not found');
    });

    it('stops new applications after a calendar deadline without deleting history',async()=>{
      prisma.playerProfile.findUnique.mockResolvedValue({id:7,userId:42})
      prisma.teamProfile.findUnique.mockResolvedValue({id:3})
      prisma.job.findUnique.mockResolvedValue({id:5,teamId:3,status:'published',deadline:new Date('2020-01-01')})
      await expect(service.create(42,{teamId:3,jobId:5,resumeType:'profile_link'} as any)).rejects.toThrow('招募已截止')
      expect(prisma.application.create).not.toHaveBeenCalled()
    })

    it('verifies jobId belongs to team when provided', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.job.findUnique.mockResolvedValue({ id: 5, teamId: 99 });

      await expect(
        service.create(42, { teamId: 3, jobId: 5, resumeType: 'profile_link' } as any),
      ).rejects.toThrow('Job does not belong to team');
    });
  });

  describe('listMine', () => {
    it('returns applications for caller player ordered by createdAt desc', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.application.findMany.mockResolvedValue([{ id: 2 }, { id: 1 }]);
      prisma.application.count.mockResolvedValue(2);

      const result = await service.listMine(42);

      expect(prisma.application.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playerId: 7 },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result).toEqual({ items: [{ id: 2 }, { id: 1 }], total: 2 });
    });

    it('returns empty shape when caller has no player profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      const result = await service.listMine(42);
      expect(result).toEqual({ items: [], total: 0 });
    });

    it('clears the unread outcome badge for decided applications', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.application.findMany.mockResolvedValue([]);
      prisma.application.count.mockResolvedValue(0);

      await service.listMine(42);

      expect(prisma.application.updateMany).toHaveBeenCalledWith({
        where: { playerId: 7, viewedByPlayer: false, status: { not: 'pending' } },
        data: { viewedByPlayer: true },
      });
    });
  });

  describe('unreadCount', () => {
    it('counts decided + unviewed applications for the caller', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.application.count.mockResolvedValue(3);

      const result = await service.unreadCount(42);

      expect(prisma.application.count).toHaveBeenCalledWith({
        where: { playerId: 7, viewedByPlayer: false, status: { not: 'pending' } },
      });
      expect(result).toEqual({ count: 3 });
    });

    it('returns zero when caller has no player profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      expect(await service.unreadCount(42)).toEqual({ count: 0 });
    });
  });

  describe('decide', () => {
    it('marks an application accepted when caller owns the team', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'pending', team: { userId: 42 } });
      prisma.application.update.mockResolvedValue({ id: 9, status: 'accepted' });

      await service.decide(42, 9, { action: 'accept' } as any);

      expect(prisma.application.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 9 },
          data: expect.objectContaining({ status: 'accepted', viewedByPlayer: false }),
        }),
      );
    });

    it('records the rejection reason on reject', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'pending', team: { userId: 42 } });
      prisma.application.update.mockResolvedValue({ id: 9, status: 'rejected' });

      await service.decide(42, 9, { action: 'reject', reason: '位置已满' } as any);

      expect(prisma.application.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'rejected', decisionReason: '位置已满' }),
        }),
      );
    });

    it('allows a team manager who is not the owner', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'pending', team: { userId: 999 } });
      teamMemberService.userCanManageTeam.mockResolvedValue(true);
      prisma.application.update.mockResolvedValue({ id: 9, status: 'accepted' });

      await service.decide(42, 9, { action: 'accept' } as any);
      expect(teamMemberService.userCanManageTeam).toHaveBeenCalledWith(42, 3);
    });

    it('rejects when caller cannot manage the team', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'pending', team: { userId: 999 } });
      teamMemberService.userCanManageTeam.mockResolvedValue(false);
      await expect(service.decide(42, 9, { action: 'accept' } as any)).rejects.toThrow('Not authorized');
    });

    it('rejects when application does not exist', async () => {
      prisma.application.findUnique.mockResolvedValue(null);
      await expect(service.decide(42, 9, { action: 'accept' } as any)).rejects.toThrow('Application not found');
    });

    it('rejects when application is already decided', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'accepted', team: { userId: 42 } });
      await expect(service.decide(42, 9, { action: 'reject' } as any)).rejects.toThrow('already decided');
      expect(prisma.application.update).not.toHaveBeenCalled();
    });
  });

  describe('listByJob', () => {
    it('returns applications for a team-owned job', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 5, teamId: 3, team: { userId: 42 } });
      prisma.application.findMany.mockResolvedValue([{ id: 1 }]);
      prisma.application.count.mockResolvedValue(1);

      const result = await service.listByJob(42, 5);
      expect(result).toEqual({ items: [{ id: 1 }], total: 1 });
    });

    it('allows a team manager who is not the owner', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 5, teamId: 3, team: { userId: 999 } });
      teamMemberService.userCanManageTeam.mockResolvedValue(true);
      prisma.application.findMany.mockResolvedValue([{ id: 1 }]);
      prisma.application.count.mockResolvedValue(1);

      const result = await service.listByJob(42, 5);
      expect(teamMemberService.userCanManageTeam).toHaveBeenCalledWith(42, 3);
      expect(result).toEqual({ items: [{ id: 1 }], total: 1 });
    });

    it('rejects when caller is neither owner nor manager', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 5, teamId: 3, team: { userId: 999 } });
      teamMemberService.userCanManageTeam.mockResolvedValue(false);
      await expect(service.listByJob(42, 5)).rejects.toThrow('Not authorized');
    });

    it('marks applications as viewed by the team', async () => {
      prisma.job.findUnique.mockResolvedValue({ id: 5, teamId: 3, team: { userId: 42 } });
      prisma.application.findMany.mockResolvedValue([{ id: 1 }]);
      prisma.application.count.mockResolvedValue(1);

      await service.listByJob(42, 5);
      expect(prisma.application.updateMany).toHaveBeenCalledWith({
        where: { jobId: 5, viewedByTeam: false },
        data: { viewedByTeam: true },
      });
    });
  });

  describe('withdraw', () => {
    it('deletes an application owned by the caller', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, status: 'pending', player: { userId: 42 } });

      const result = await service.withdraw(42, 9);
      expect(prisma.application.delete).toHaveBeenCalledWith({ where: { id: 9 } });
      expect(result).toEqual({ id: 9 });
    });

    it('rejects when application does not exist', async () => {
      prisma.application.findUnique.mockResolvedValue(null);
      await expect(service.withdraw(42, 9)).rejects.toThrow('Application not found');
    });

    it('rejects when caller does not own the application', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, player: { userId: 999 } });
      await expect(service.withdraw(42, 9)).rejects.toThrow('Not authorized');
      expect(prisma.application.delete).not.toHaveBeenCalled();
    });

    it('rejects withdrawing an already-decided application', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 9, status: 'accepted', player: { userId: 42 } });
      await expect(service.withdraw(42, 9)).rejects.toThrow('Cannot withdraw a decided application');
      expect(prisma.application.delete).not.toHaveBeenCalled();
    });
  });
});
