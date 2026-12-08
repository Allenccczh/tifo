import { TeamMatchReminderService } from './team-match-reminder.service';

describe('TeamMatchReminderService', () => {
  it('retries a pre-send database failure without consuming the grant', async () => {
    const publication = {
      matchId: 10, requestId: 'request-id', homeTeamId: 2, awayTeamId: null,
      cursorUserId: 0, publishedAt: new Date('2026-01-01'), completedAt: null,
    };
    const match = {
      id: 10, homeTeamId: 2, awayTeamId: null, status: 'upcoming',
      competition: 'League', venue: 'Ground', matchDate: '2099-01-01', matchTime: '12:00',
    };
    const tx = {
      $queryRaw: jest.fn(),
      teamMatchReminder: {
        findUnique: jest.fn().mockResolvedValue({
          teamId: 2, recipientOpenid: 'openid', availableSince: new Date('2025-12-31'),
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      teamMatchReminderDelivery: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      match: { findUnique: jest.fn().mockRejectedValueOnce(new Error('read failed')).mockResolvedValue(match) },
      teamProfile: { findFirst: jest.fn().mockResolvedValue({ id: 2 }) },
      user: { findUnique: jest.fn().mockResolvedValue({ isActive: true, openid: 'openid' }) },
    };
    const prisma = { $transaction: jest.fn(callback => callback(tx)) };
    const wechat = { settings: { templateId: 'template' }, canSubscribe: jest.fn().mockReturnValue(true), send: jest.fn().mockResolvedValue('sent') };
    const service = new TeamMatchReminderService(prisma as any, wechat as any);

    await expect(service['deliver'](publication, 5, [2], 'token')).rejects.toThrow('read failed');
    expect(tx.teamMatchReminderDelivery.create).not.toHaveBeenCalled();
    expect(tx.teamMatchReminder.update).not.toHaveBeenCalled();
    expect(wechat.send).not.toHaveBeenCalled();

    await service['deliver'](publication, 5, [2], 'token');
    expect(wechat.send).toHaveBeenCalledWith('token', 'openid', match, 2);
    expect(tx.teamMatchReminderDelivery.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'sent' }) }),
    );
  });
});
