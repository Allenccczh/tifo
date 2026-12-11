import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { hashRewardUrl, normalizeRewardUrl, ReferralService } from './referral.service';

describe('normalizeRewardUrl', () => {
  it('accepts http/https URLs with hash routes and query params and strips wrapping quotes', () => {
    const raw = '  “http://shop.example.com/#/goodsDetail/abc?goodId=1&goodsCode=CODE001”  ';
    expect(normalizeRewardUrl(raw)).toBe(
      'http://shop.example.com/#/goodsDetail/abc?goodId=1&goodsCode=CODE001',
    );
  });

  it('rejects empty, embedded whitespace/control chars, non-http(s), or invalid URLs', () => {
    expect(() => normalizeRewardUrl('   ')).toThrow('链接不能为空');
    expect(() => normalizeRewardUrl('http://shop.example.com/a http://shop.example.com/b')).toThrow('链接不能包含空格或控制字符');
    expect(() => normalizeRewardUrl('http://shop.example.com/\t/a')).toThrow('链接不能包含空格或控制字符');
    expect(() => normalizeRewardUrl('ftp://shop.example.com/a')).toThrow('仅支持 http:// 或 https:// 链接');
    expect(() => normalizeRewardUrl('not-a-url')).toThrow('不是有效的网址格式');
    expect(() => normalizeRewardUrl(`https://shop.example.com/${'a'.repeat(1000)}`)).toThrow('链接长度不能超过');
  });
});

describe('ReferralService (unit)', () => {
  const makePrisma = () => {
    const prisma: any = {
      playerProfile: { findUnique: jest.fn() },
      teamProfile: { findUnique: jest.fn() },
      referral: { findFirst: jest.fn() },
      referralReward: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      referralRewardLink: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        createMany: jest.fn(),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      auditLog: { create: jest.fn() },
      $queryRaw: jest.fn(),
      $transaction: jest.fn(async (cb: any) => cb(prisma)),
    };
    return prisma;
  };

  it('batchCreateLinks trims, dedupes, inserts, and logs audit', async () => {
    const prisma = makePrisma();
    prisma.referralRewardLink.createMany.mockResolvedValue({ count: 2 });
    const service = new ReferralService(prisma);

    const url1 = 'http://shop.example.com/#/goodsDetail/demo?goodsCode=AAA';
    const url2 = 'https://shop.example.com/#/goodsDetail/demo?goodsCode=BBB';
    const res = await service.batchCreateLinks(99, {
      urls: [`“${url1}”`, url1, url2],
      note: '首批券',
    });

    expect(res).toEqual({ totalSubmitted: 3, createdCount: 2, skippedDuplicateCount: 1 });
    expect(prisma.referralRewardLink.createMany).toHaveBeenCalledWith({
      data: [
        { url: url1, urlHash: hashRewardUrl(url1), note: '首批券', createdBy: 99 },
        { url: url2, urlHash: hashRewardUrl(url2), note: '首批券', createdBy: 99 },
      ],
      skipDuplicates: true,
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          operatorId: 99,
          targetType: 'referral_reward_link',
          action: 'batch_create',
        }),
      }),
    );
  });

  it('batchCreateLinks rejects the entire batch if any URL is invalid', async () => {
    const prisma = makePrisma();
    const service = new ReferralService(prisma);

    await expect(
      service.batchCreateLinks(99, {
        urls: ['http://shop.example.com/ok', 'invalid-url'],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.referralRewardLink.createMany).not.toHaveBeenCalled();
  });

  it('deleteLink refuses deleting an assigned link and throws 404 when missing', async () => {
    const prisma = makePrisma();
    const service = new ReferralService(prisma);

    prisma.referralRewardLink.findUnique.mockResolvedValueOnce(null);
    await expect(service.deleteLink(1, 404)).rejects.toThrow(NotFoundException);

    prisma.referralRewardLink.findUnique.mockResolvedValueOnce({
      id: 10,
      url: 'http://shop.example.com/1',
      note: null,
      status: 'assigned',
      assignedUserId: 7,
    });
    await expect(service.deleteLink(1, 10)).rejects.toThrow('已发放的奖励链接不可删除');
    expect(prisma.referralRewardLink.deleteMany).not.toHaveBeenCalled();
  });

  it('claimReward recovers idempotently from P2002 race condition', async () => {
    const prisma = makePrisma();
    const claimedAt = new Date('2026-12-11T08:00:00Z');
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.19.2',
      }),
    );
    prisma.referralReward.findUnique.mockResolvedValueOnce({
      claimedAt,
      rewardLink: { url: 'http://shop.example.com/race', note: '批次A' },
    });

    const service = new ReferralService(prisma);
    const result = await service.claimReward(42);
    expect(result).toEqual({
      claimed: true,
      claimedAt,
      rewardUrl: 'http://shop.example.com/race',
      rewardNote: '批次A',
    });
  });
});
