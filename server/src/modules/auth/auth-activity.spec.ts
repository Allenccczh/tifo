import { Logger } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('authenticated account activity', () => {
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
  it('records server time for only the authenticated account and never regresses it', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-16T16:01:00Z'));
    let lastActiveAt: Date | null = null;
    const updateMany = jest.fn(async ({ where, data }) => {
      expect(where.id).toBe(7);
      const previous: Date | null = lastActiveAt;
      if (!previous || +previous < +where.OR[1].lastActiveAt.lt) { lastActiveAt = data.lastActiveAt; return { count: 1 }; }
      return { count: 0 };
    });
    const service = new AuthService({ user: { updateMany } } as never, {} as never, {} as never, {} as never, { get: () => undefined } as never);
    await service.recordActivity(7);
    expect(lastActiveAt).toEqual(new Date('2026-11-16T16:01:00Z'));
    jest.setSystemTime(new Date('2026-11-16T15:59:00Z'));
    await service.recordActivity(7);
    expect(lastActiveAt).toEqual(new Date('2026-11-16T16:01:00Z'));
  });
  it('does not fail the login/open flow when activity storage is unavailable', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const service = new AuthService({ user: { updateMany: jest.fn().mockRejectedValue(new Error('offline')) } } as never, {} as never, {} as never, {} as never, { get: () => undefined } as never);
    await expect(service.recordActivity(7)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });
});
