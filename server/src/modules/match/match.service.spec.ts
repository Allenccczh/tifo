import { Test } from '@nestjs/testing';
import { MatchService } from './match.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('MatchService', () => {
  let service: MatchService;
  const prisma = {
    match: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        MatchService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = mod.get(MatchService);
  });

  it('findByTeamName queries matches across home/away fields', async () => {
    prisma.match.findMany.mockResolvedValue([]);
    await service.findByTeamName('Foo');
    expect(prisma.match.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { homeTeam: { contains: 'Foo' } },
            { awayTeam: { contains: 'Foo' } },
          ]),
        }),
      }),
    );
  });
});
