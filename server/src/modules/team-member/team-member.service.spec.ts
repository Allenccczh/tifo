import { Test } from '@nestjs/testing';
import { TeamMemberService } from './team-member.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('TeamMemberService', () => {
  let service: TeamMemberService;
  const prisma = {
    teamProfile: { findUnique: jest.fn() },
    playerProfile: { findUnique: jest.fn() },
    teamMember: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        TeamMemberService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(TeamMemberService);
  });

  it('keeps the taken-down team roster available to its manager, while denying other viewers', async () => {
    prisma.teamProfile.findUnique.mockResolvedValue({
      id: 3, userId: 42, auditStatus: 3, createdAt: new Date(),
      user: { id: 42, nickname: 'Owner', playerProfile: { id: 7, userId: 42, auditStatus: 3 } },
    });
    prisma.teamMember.findMany.mockResolvedValue([{ id: 8, playerId: 9, player: { id: 9 } }]);
    prisma.playerProfile.findUnique.mockResolvedValue(null);
    await expect(service.listMembersForTeam(3)).rejects.toThrow('Profile not accessible');
    await expect(service.listMembersForTeam(3, 99)).rejects.toThrow('Profile not accessible');
    const result = await service.listMembersForTeam(3, 42);
    expect(result.items.map((item) => item.playerId)).toEqual([7, 9]);
    expect(prisma.teamMember.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { teamId: 3, status: 'active' } }));
  });

  describe('invite', () => {
    it('creates a pending TeamMember when inviter is team owner', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.findUnique.mockResolvedValue(null);
      prisma.teamMember.create.mockResolvedValue({ id: 1 });

      await service.invite(42, { teamId: 3, playerId: 7 } as any);

      expect(prisma.teamMember.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          teamId: 3,
          playerId: 7,
          status: 'pending',
          role: 'member',
          invitedBy: 42,
        }),
      });
    });

    it('rejects when inviter is not team member and not owner', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 999 });
      prisma.playerProfile.findUnique.mockResolvedValueOnce({ id: 5, userId: 42 });
      prisma.teamMember.findFirst.mockResolvedValue(null);

      await expect(
        service.invite(42, { teamId: 3, playerId: 7 } as any),
      ).rejects.toThrow('Not authorized');
    });

    it('rejects when invitation / membership already exists', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.findUnique.mockResolvedValue({ id: 1, status: 'active' });

      await expect(
        service.invite(42, { teamId: 3, playerId: 7 } as any),
      ).rejects.toThrow('Already member or invited');
    });

    it('revives a previously rejected row into a pending invitation', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.findUnique.mockResolvedValue({ id: 1, status: 'rejected' });
      prisma.teamMember.update.mockResolvedValue({ id: 1, status: 'pending' });

      await service.invite(42, { teamId: 3, playerId: 7 } as any);

      expect(prisma.teamMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ status: 'pending', invitedBy: 42 }),
        }),
      );
      expect(prisma.teamMember.create).not.toHaveBeenCalled();
    });
  });

  describe('respond', () => {
    it('activates on accept', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'pending',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.update.mockResolvedValue({ id: 1, status: 'active' });

      await service.respond(99, 1, { action: 'accept' } as any);

      expect(prisma.teamMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('deletes invitation on reject', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'pending',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 99 });
      prisma.teamMember.delete.mockResolvedValue({ id: 1 });

      await service.respond(99, 1, { action: 'reject' } as any);

      expect(prisma.teamMember.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('rejects when caller is not the invited player', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'pending',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 8, userId: 42 });

      await expect(
        service.respond(42, 1, { action: 'accept' } as any),
      ).rejects.toThrow('Not authorized');
    });
  });

  describe('listMyInvitations', () => {
    it('returns pending invitations for the caller', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamMember.findMany.mockResolvedValue([{ id: 1 }]);

      const result = await service.listMyInvitations(42);

      expect(prisma.teamMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playerId: 7, status: 'pending' },
        }),
      );
      expect(result.items).toEqual([{ id: 1 }]);
    });
  });

  describe('listTeamsForPlayer', () => {
    it('returns active memberships for a player', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, auditStatus: 0 });
      prisma.teamMember.findMany.mockResolvedValue([{ id: 1, teamId: 3 }]);

      const result = await service.listTeamsForPlayer(7);

      expect(prisma.teamMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playerId: 7, status: 'active', team: { auditStatus: { not: 3 } } },
        }),
      );
      expect(result.items).toEqual([{ id: 1, teamId: 3 }]);
    });
  });

  describe('leave', () => {
    it('lets a player leave a team', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'active',
      });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamMember.delete.mockResolvedValue({ id: 1 });

      await service.leave(42, 1);

      expect(prisma.teamMember.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });

  describe('removeMember', () => {
    it('lets team owner remove a member', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({
        id: 1, teamId: 3, playerId: 7, status: 'active',
      });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.teamMember.findMany.mockResolvedValue([]);
      prisma.teamMember.delete.mockResolvedValue({ id: 1 });

      await service.removeMember(42, 1);

      expect(prisma.teamMember.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });

  describe('requestJoin', () => {
    it('creates a requested TeamMember for the caller player', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 999 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42, auditStatus: 1 });
      prisma.teamMember.findUnique.mockResolvedValue(null);
      prisma.teamMember.create.mockResolvedValue({ id: 1 });

      await service.requestJoin(42, 3);

      expect(prisma.teamMember.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          teamId: 3,
          playerId: 7,
          status: 'requested',
          role: 'member',
          invitedBy: null,
        }),
      });
    });

    it('rejects joining your own team', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });

      await expect(service.requestJoin(42, 3)).rejects.toThrow('Cannot join your own team');
    });

    it('rejects a duplicate pending request', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 999 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42, auditStatus: 1 });
      prisma.teamMember.findUnique.mockResolvedValue({ id: 1, status: 'requested' });

      await expect(service.requestJoin(42, 3)).rejects.toThrow('Request already pending');
    });

    it('rejects when the player profile is not approved', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 999 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42, auditStatus: 0 });

      await expect(service.requestJoin(42, 3)).rejects.toThrow('Player profile must be approved first');
    });

    it('revives a previously rejected request', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 999 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42, auditStatus: 1 });
      prisma.teamMember.findUnique.mockResolvedValue({ id: 9, status: 'rejected' });
      prisma.teamMember.update.mockResolvedValue({ id: 9, status: 'requested' });

      await service.requestJoin(42, 3);

      expect(prisma.teamMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 9 },
          data: expect.objectContaining({ status: 'requested', invitedBy: null }),
        }),
      );
      expect(prisma.teamMember.create).not.toHaveBeenCalled();
    });
  });

  describe('listJoinRequests', () => {
    it('returns requested members for teams the user manages', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamMember.findMany
        .mockResolvedValueOnce([]) // manageableTeamIds active owner/admin memberships
        .mockResolvedValueOnce([{ id: 9, teamId: 3, status: 'requested' }]);

      const result = await service.listJoinRequests(42);

      expect(prisma.teamMember.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { teamId: { in: [3] }, status: 'requested' },
        }),
      );
      expect(result.items).toEqual([{ id: 9, teamId: 3, status: 'requested' }]);
    });
  });

  describe('approveRequest', () => {
    it('activates a request on accept when caller manages the team', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'requested' });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.teamMember.update.mockResolvedValue({ id: 9, status: 'active' });

      await service.approveRequest(42, 9, { action: 'accept' } as any);

      expect(prisma.teamMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 9 },
          data: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('marks a request rejected (kept for the applicant) on reject', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'requested' });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });
      prisma.teamMember.update.mockResolvedValue({ id: 9, status: 'rejected' });

      await service.approveRequest(42, 9, { action: 'reject' } as any);

      expect(prisma.teamMember.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 9 },
          data: expect.objectContaining({ status: 'rejected' }),
        }),
      );
      expect(prisma.teamMember.delete).not.toHaveBeenCalled();
    });

    it('rejects when the membership is no longer a pending request', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({ id: 9, teamId: 3, status: 'active' });

      await expect(
        service.approveRequest(42, 9, { action: 'accept' } as any),
      ).rejects.toThrow('Request no longer pending');
    });
  });

  describe('listMySentRequests', () => {
    it('returns the caller player\'s own requests (requested/rejected/active)', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamMember.findMany.mockResolvedValue([{ id: 9, status: 'rejected' }]);

      const result = await service.listMySentRequests(42);

      expect(prisma.teamMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { playerId: 7, invitedBy: null, status: { in: ['requested', 'rejected', 'active'] } },
        }),
      );
      expect(result.items).toEqual([{ id: 9, status: 'rejected' }]);
    });

    it('returns empty shape when caller has no player profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      const result = await service.listMySentRequests(42);
      expect(result).toEqual({ items: [], total: 0 });
    });
  });

  describe('userManagesAnyTeam', () => {
    it('returns false when no userId is provided', async () => {
      expect(await service.userManagesAnyTeam(undefined)).toBe(false);
    });

    it('returns true when the user owns a team', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      prisma.teamMember.findMany.mockResolvedValue([]);

      expect(await service.userManagesAnyTeam(42)).toBe(true);
    });

    it('returns true when the user is an owner/admin member of a team', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7 });
      prisma.teamMember.findMany.mockResolvedValue([{ teamId: 5 }]);

      expect(await service.userManagesAnyTeam(42)).toBe(true);
    });

    it('returns false when the user manages no team', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7 });
      prisma.teamMember.findMany.mockResolvedValue([]);

      expect(await service.userManagesAnyTeam(42)).toBe(false);
    });
  });

  describe('notificationCounts', () => {
    it('returns invitation and join-request counts', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 3 });
      prisma.teamMember.findMany.mockResolvedValue([]); // manageableTeamIds memberships
      prisma.teamMember.count
        .mockResolvedValueOnce(2) // pending invitations
        .mockResolvedValueOnce(1); // join requests

      const result = await service.notificationCounts(42);

      expect(result).toEqual({ invitations: 2, joinRequests: 1 });
    });
  });
});
