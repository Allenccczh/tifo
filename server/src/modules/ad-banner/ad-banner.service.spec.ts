import { Test } from '@nestjs/testing';
import { AdBannerService } from './ad-banner.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('AdBannerService', () => {
  let service: AdBannerService;
  const prisma = {
    adBanner: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        AdBannerService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(AdBannerService);
  });

  it('listActive filters by enabled=true and within time window', async () => {
    prisma.adBanner.findMany.mockResolvedValue([]);

    await service.listActive();

    const call = prisma.adBanner.findMany.mock.calls[0][0];
    expect(call.where.enabled).toBe(true);
    expect(call.where.AND).toEqual(
      expect.arrayContaining([
        { OR: [{ startAt: null }, { startAt: { lte: expect.any(Date) } }] },
        { OR: [{ endAt: null }, { endAt: { gte: expect.any(Date) } }] },
      ]),
    );
    expect(call.orderBy).toEqual({ sortOrder: 'asc' });
  });

  it('recordClick increments clickCount for the banner', async () => {
    prisma.adBanner.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.recordClick(7);

    expect(prisma.adBanner.updateMany).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { clickCount: { increment: 1 } },
    });
    expect(result).toEqual({ ok: true });
  });
});
