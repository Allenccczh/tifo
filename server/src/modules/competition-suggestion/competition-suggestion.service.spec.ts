import 'reflect-metadata';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CompetitionSuggestionService } from './competition-suggestion.service';

describe('CompetitionSuggestionService', () => {
  let service: CompetitionSuggestionService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      competitionSuggestion: {
        count: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      competition: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn((cb: any) => cb(prisma));
    service = new CompetitionSuggestionService(prisma, {
      assertTextSafe: jest.fn(),
    } as any);
  });

  describe('submit', () => {
    it('creates a suggestion when under the daily cap', async () => {
      prisma.competitionSuggestion.count.mockResolvedValue(0);
      prisma.competitionSuggestion.findFirst.mockResolvedValue(null);
      prisma.competitionSuggestion.create.mockResolvedValue({ id: 1 });

      const res = await service.submit(7, { name: '  周末联赛  ', note: '  ' } as any);

      expect(prisma.competitionSuggestion.create).toHaveBeenCalledWith({
        data: { userId: 7, name: '周末联赛', region: null, note: null },
      });
      expect(res).toEqual({ id: 1 });
    });

    it('rejects when the daily cap is reached', async () => {
      prisma.competitionSuggestion.count.mockResolvedValue(10);
      await expect(service.submit(7, { name: '市联赛' } as any)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.competitionSuggestion.create).not.toHaveBeenCalled();
    });

    it('rejects a duplicate pending suggestion from the same user', async () => {
      prisma.competitionSuggestion.count.mockResolvedValue(1);
      prisma.competitionSuggestion.findFirst.mockResolvedValue({ id: 2 });
      await expect(service.submit(7, { name: '市联赛' } as any)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('listForAdmin', () => {
    it('annotates rows with similar competitions and defaults to pending', async () => {
      prisma.competitionSuggestion.findMany.mockResolvedValue([
        { id: 1, name: '市联赛', user: {}, competition: null, reviewer: null },
      ]);
      prisma.competitionSuggestion.count.mockResolvedValue(1);
      prisma.competition.findMany.mockResolvedValue([
        { id: 5, name: '市联赛' },
        { id: 6, name: '青年杯' },
      ]);

      const res = await service.listForAdmin({});

      expect(prisma.competitionSuggestion.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'pending' } }),
      );
      expect(res.items[0].similarCompetitions).toEqual([{ id: 5, name: '市联赛' }]);
      expect(res.items[0].hasExactMatch).toBe(true);
    });
  });

  describe('approve', () => {
    it('merges into an existing competition', async () => {
      prisma.competitionSuggestion.findUnique.mockResolvedValue({
        id: 1,
        status: 'pending',
        name: '市联赛',
      });
      prisma.competition.findUnique.mockResolvedValue({ id: 5 });
      prisma.competitionSuggestion.update.mockResolvedValue({ id: 1, status: 'approved' });

      const res = await service.approve(9, 1, { mode: 'merge', competitionId: 5 } as any);

      expect(prisma.competitionSuggestion.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ status: 'approved', competitionId: 5 }),
        }),
      );
      expect(res).toEqual({ id: 1, status: 'approved' });
    });

    it('creates a new competition then links it', async () => {
      prisma.competitionSuggestion.findUnique.mockResolvedValue({
        id: 1,
        status: 'pending',
        name: '新城超级联赛',
      });
      prisma.competition.findFirst.mockResolvedValue(null);
      prisma.competition.create.mockResolvedValue({ id: 42, name: '新城超级联赛' });
      prisma.competitionSuggestion.update.mockResolvedValue({ id: 1, status: 'approved' });

      await service.approve(9, 1, { mode: 'create', type: 'league', level: 'city' } as any);

      expect(prisma.competition.create).toHaveBeenCalled();
      expect(prisma.competitionSuggestion.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ competitionId: 42 }),
        }),
      );
      const auditTargetType = prisma.auditLog.create.mock.calls.at(-1)[0].data.targetType;
      expect(auditTargetType.length).toBeLessThanOrEqual(20);
    });

    it('blocks creating a duplicate competition name', async () => {
      prisma.competitionSuggestion.findUnique.mockResolvedValue({
        id: 1,
        status: 'pending',
        name: '市联赛',
      });
      prisma.competition.findFirst.mockResolvedValue({ id: 5, name: '市联赛' });

      await expect(
        service.approve(9, 1, { mode: 'create', type: 'league', level: 'city' } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects when the suggestion is already processed', async () => {
      prisma.competitionSuggestion.findUnique.mockResolvedValue({
        id: 1,
        status: 'approved',
      });
      await expect(
        service.approve(9, 1, { mode: 'merge', competitionId: 5 } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws when the suggestion does not exist', async () => {
      prisma.competitionSuggestion.findUnique.mockResolvedValue(null);
      await expect(
        service.approve(9, 99, { mode: 'merge', competitionId: 5 } as any),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('reject', () => {
    it('marks a pending suggestion rejected and logs it', async () => {
      prisma.competitionSuggestion.findUnique.mockResolvedValue({
        id: 1,
        status: 'pending',
      });
      prisma.competitionSuggestion.update.mockResolvedValue({ id: 1, status: 'rejected' });

      const res = await service.reject(9, 1, { reviewNote: '重复' } as any);

      expect(prisma.competitionSuggestion.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'rejected', reviewNote: '重复' }),
        }),
      );
      expect(prisma.auditLog.create).toHaveBeenCalled();
      const auditTargetType = prisma.auditLog.create.mock.calls.at(-1)[0].data.targetType;
      expect(auditTargetType.length).toBeLessThanOrEqual(20);
      expect(res).toEqual({ id: 1, status: 'rejected' });
    });
  });
});
