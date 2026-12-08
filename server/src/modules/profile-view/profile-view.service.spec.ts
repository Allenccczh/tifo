import { Test } from '@nestjs/testing';
import { ProfileViewService } from './profile-view.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ProfileViewService', () => {
  let service: ProfileViewService;
  const prisma = {
    profileView: { findFirst: jest.fn(), create: jest.fn(), findMany: jest.fn(), deleteMany: jest.fn() },
    playerProfile: { findUnique: jest.fn(), findMany: jest.fn() },
    teamProfile: { findUnique: jest.fn(), findMany: jest.fn() },
    user: { findUnique: jest.fn(), update: jest.fn() },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.user.findUnique.mockResolvedValue({ id: 42, incognitoView: false, profileViewsSeenAt: null });
    prisma.user.update.mockResolvedValue({});
    prisma.teamProfile.findMany.mockResolvedValue([]);
    prisma.playerProfile.findMany.mockResolvedValue([]);
    const mod = await Test.createTestingModule({
      providers: [
        ProfileViewService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(ProfileViewService);
  });

  describe('record', () => {
    it.each(['player', 'team'] as const)('records the active %s identity rather than inferring it from owned profiles', async (role) => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 3, userId: 99 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 4, userId: 42 });
      prisma.profileView.findFirst.mockResolvedValue(null);
      await service.record(42, { targetId: 3, targetType: 'player' }, role);
      expect(prisma.profileView.create).toHaveBeenCalledWith({ data: expect.objectContaining({ viewerRole: role }) });
      expect(prisma.profileView.findFirst).toHaveBeenCalledWith({ where: expect.objectContaining({ viewerRole: role }) });
    });
    it('creates a view with viewer role player', async () => {
      prisma.profileView.findFirst.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 5, userId: 42 });
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.profileView.create.mockResolvedValue({ id: 1 });

      await service.record(42, { targetId: 3, targetType: 'team' } as any, 'player');

      expect(prisma.profileView.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          viewerId: 42,
          viewerRole: 'player',
          targetId: 3,
          targetType: 'team',
        }),
      });
    });

    it('dedups within 24h', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 5, userId: 42 });
      prisma.profileView.findFirst.mockResolvedValue({ id: 99 });

      await service.record(42, { targetId: 3, targetType: 'team' } as any, 'player');

      expect(prisma.profileView.create).not.toHaveBeenCalled();
    });

    it('skips when viewer is viewing own target', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 3, userId: 42 });

      await service.record(42, { targetId: 3, targetType: 'player' } as any, 'player');

      expect(prisma.profileView.create).not.toHaveBeenCalled();
    });

    it('skips recording when viewer has incognito enabled', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValueOnce({ id: 42, incognitoView: true });

      const res = await service.record(42, { targetId: 3, targetType: 'team' } as any, 'player');

      expect(res).toEqual({ ok: true, skipped: 'incognito' });
      expect(prisma.profileView.create).not.toHaveBeenCalled();
    });
  });

  describe('listMine', () => {
    it('marks team visitors seen without clearing the player unread state', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 8 });
      prisma.profileView.findMany.mockResolvedValue([]);
      await service.listMine(42, 'team');
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 42 }, data: { teamProfileViewsSeenAt: expect.any(Date) } });
    });
    it('returns views of my player profile aggregated', async () => {
      prisma.teamProfile.findUnique.mockResolvedValueOnce(null);
      prisma.playerProfile.findUnique.mockResolvedValueOnce({ id: 7 });
      prisma.profileView.findMany.mockResolvedValue([
        { viewerId: 10, viewerRole: 'team', viewedAt: new Date() },
      ]);
      prisma.teamProfile.findMany.mockResolvedValue([{ userId: 10, id: 3, teamName: 'Foo' }]);

      const result = await service.listMine(42, 'player');

      expect(result.target).toBe('player');
      expect(result.items).toHaveLength(1);
    });

    it('returns empty when caller has neither profile', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue(null);
      prisma.teamProfile.findUnique.mockResolvedValue(null);

      const result = await service.listMine(42, 'player');

      expect(result).toEqual({ target: null, items: [], total: 0 });
    });

    it('marks profile views as seen', async () => {
      prisma.teamProfile.findUnique.mockResolvedValueOnce(null);
      prisma.playerProfile.findUnique.mockResolvedValueOnce({ id: 7 });
      prisma.profileView.findMany.mockResolvedValue([]);

      await service.listMine(42, 'player');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 42 },
        data: { playerProfileViewsSeenAt: expect.any(Date) },
      });
    });
  });

  describe('clearMine', () => {
    it('clears only the active team profile on a dual-role account', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 8 });
      prisma.profileView.deleteMany.mockResolvedValue({ count: 1 });
      await service.clearMine(42, 'team');
      expect(prisma.profileView.deleteMany).toHaveBeenCalledWith({ where: { targetId: 8, targetType: 'team' } });
    });
    it('deletes all views targeting my profile', async () => {
      prisma.teamProfile.findUnique.mockResolvedValueOnce(null);
      prisma.playerProfile.findUnique.mockResolvedValueOnce({ id: 7 });
      prisma.profileView.deleteMany.mockResolvedValue({ count: 4 });

      const result = await service.clearMine(42, 'player');

      expect(prisma.profileView.deleteMany).toHaveBeenCalledWith({
        where: { targetId: 7, targetType: 'player' },
      });
      expect(result).toEqual({ ok: true, deleted: 4 });
    });

    it('returns 0 when caller has neither profile', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue(null);

      const result = await service.clearMine(42, 'player');

      expect(result).toEqual({ ok: true, deleted: 0 });
      expect(prisma.profileView.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('settings', () => {
    it('reads incognito setting', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ incognitoView: true });

      expect(await service.getSettings(42)).toEqual({ incognitoView: true });
    });

    it('updates incognito setting', async () => {
      const result = await service.updateSettings(42, true);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 42 },
        data: { incognitoView: true },
      });
      expect(result).toEqual({ incognitoView: true });
    });
  });

  describe('unreadCount', () => {
    it.each(['player', 'team'] as const)('uses the %s profile and its own unread time on a dual-role account', async (role) => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 8 });
      const playerSeenAt = new Date(Date.now() - 60_000);
      const teamSeenAt = new Date(Date.now() - 120_000);
      prisma.user.findUnique.mockResolvedValue({ playerProfileViewsSeenAt: playerSeenAt, teamProfileViewsSeenAt: teamSeenAt });
      prisma.profileView.findMany.mockResolvedValue([]);

      expect(await service.unreadCount(42, role)).toEqual({ count: 0 });
      expect(prisma.profileView.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {
        targetId: role === 'player' ? 7 : 8,
        targetType: role,
        viewerRole: role === 'player' ? 'team' : 'player',
        viewedAt: { gt: role === 'player' ? playerSeenAt : teamSeenAt },
      } }));
    });

    it('excludes same-role visitors and visitors without a profile from both list and badge', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7 });
      prisma.teamProfile.findUnique.mockResolvedValue({ id: 8 });
      prisma.profileView.findMany.mockResolvedValue([
        { viewerId: 10, viewerRole: 'team', viewedAt: new Date() },
        { viewerId: 11, viewerRole: 'team', viewedAt: new Date() },
        { viewerId: 12, viewerRole: 'player', viewedAt: new Date() },
      ]);
      prisma.teamProfile.findMany.mockResolvedValue([{ userId: 10, id: 3, teamName: '访客球队' }]);
      prisma.playerProfile.findMany.mockResolvedValue([{ userId: 12, id: 4 }]);
      expect(await service.unreadCount(42, 'player')).toEqual({ count: 1 });
      const list = await service.listMine(42, 'player');
      expect(list.total).toBe(1);
      expect(list.items[0]).toMatchObject({ team: { id: 3 } });
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 42 }, data: { playerProfileViewsSeenAt: expect.any(Date) } });
    });

    it('bounds unread visitors to the same 30-day window as the list', async () => {
      prisma.playerProfile.findUnique.mockResolvedValue({ id: 7 });
      prisma.profileView.findMany.mockResolvedValue([]);
      const start = Date.now();
      await service.unreadCount(42, 'player');
      const since = prisma.profileView.findMany.mock.calls[0][0].where.viewedAt.gt.getTime();
      expect(since).toBeGreaterThanOrEqual(start - 30 * 24 * 3600 * 1000);
      expect(since).toBeLessThanOrEqual(Date.now() - 30 * 24 * 3600 * 1000);
    });

    it('does not resolve an unrelated profile for admin or no active role', async () => {
      expect(await service.unreadCount(42, 'admin')).toEqual({ count: 0 });
      expect(await service.listMine(42, null)).toEqual({ target: null, items: [], total: 0 });
      expect(prisma.profileView.findMany).not.toHaveBeenCalled();
    });

    it('counts unique viewers since last seen', async () => {
      prisma.teamProfile.findUnique.mockResolvedValueOnce(null);
      prisma.playerProfile.findUnique.mockResolvedValueOnce({ id: 7 });
      prisma.user.findUnique.mockResolvedValueOnce({ playerProfileViewsSeenAt: new Date('2020-01-01') });
      prisma.profileView.findMany.mockResolvedValue([
        { viewerRole: 'team', viewerId: 10 },
        { viewerRole: 'team', viewerId: 10 },
        { viewerRole: 'team', viewerId: 11 },
      ]);
      prisma.teamProfile.findMany.mockResolvedValue([{ userId: 10, id: 3 }, { userId: 11, id: 4 }]);

      expect(await service.unreadCount(42, 'player')).toEqual({ count: 2 });
    });

    it('returns 0 when caller has neither profile', async () => {
      prisma.teamProfile.findUnique.mockResolvedValue(null);
      prisma.playerProfile.findUnique.mockResolvedValue(null);

      expect(await service.unreadCount(42, 'player')).toEqual({ count: 0 });
    });
  });
});
