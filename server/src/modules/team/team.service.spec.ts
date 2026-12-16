jest.mock('../../common/utils/discovery-ranking', () => ({ rankedProfilePage: async (page: number, pageSize: number, count: any, find: any) => ({ items: await find({}, (page - 1) * pageSize, pageSize), total: await count({}) }) }));
jest.mock('../../common/utils/profile-score', () => ({ refreshProfileScore: jest.fn(), lockProfileForScore: jest.fn() }));
jest.mock('../referral/referral-completion', () => ({ recordReferralCompletion: jest.fn() }));
import { TeamService } from './team.service';
import { TeamFilterDto } from './dto/team-filter.dto';

describe('TeamService profile updates', () => {
  const images = ['/uploads/one.png', '/uploads/two.png', '/uploads/three.png'];
  const create = jest.fn().mockResolvedValue({ id: 1 });
  const update = jest.fn().mockResolvedValue({ count: 1 });
  const tx = {
    teamProfile: { create, updateMany: update, findUnique: jest.fn().mockResolvedValue({ id: 1 }) },
    userRole: { upsert: jest.fn() },
    user: { findUnique: jest.fn().mockResolvedValue({ userType: 2 }) },
  };
  const service = createTeamService({ ...tx, $transaction: jest.fn((callback) => callback(tx)) } as never, { assertTextSafe: jest.fn() } as never);

  beforeEach(() => { create.mockClear(); update.mockClear(); });

  it.each([
    [{ locationProvince: '全国', locationCity: '' }, null],
    [{ locationCity: '' }, null],
    [{ locationCity: '广州市' }, undefined],
    [{}, undefined],
  ])('only clears stale address details when changing region: %j', async (region, expected) => {
    tx.teamProfile.findUnique.mockResolvedValueOnce({ id: 1, locationProvince: '广东省', locationCity: '广州市' });
    await service.updateMyProfile(7, { teamName: 'TiFo FC', ...region });
    expect(update.mock.calls[0][0].data).toMatchObject({ locationDistrict: expected, locationStreet: expected });
  });

  it('persists trophy pictures and submits the new team for review', async () => {
    await service.create(7, { teamName: 'TiFo FC', trophyWallUrls: images });
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ trophyWallUrls: images, auditStatus: 0 }) });
  });

  it.each([images, [], undefined])('updates, clears or preserves pictures: %j', async (trophyWallUrls) => {
    await service.updateMyProfile(7, { teamName: 'TiFo FC', ...(trophyWallUrls === undefined ? {} : { trophyWallUrls }) });
    expect(update).toHaveBeenCalledWith({ where: { id: 1 }, data: expect.objectContaining({ trophyWallUrls }) });
  });
});

describe('TeamService participation info', () => {
  it('persists participation fields when creating a team', async () => {
    const create = jest.fn().mockResolvedValue({ id: 1 });
    const assertTextSafe = jest.fn();
    const tx = {
      teamProfile: { create },
      userRole: { upsert: jest.fn() },
      user: { findUnique: jest.fn().mockResolvedValue({ userType: 2 }), update: jest.fn() },
    };
    const prisma = { $transaction: jest.fn((callback) => callback(tx)) };
    const service = createTeamService(prisma as never, { assertTextSafe } as never);

    await service.create(7, {
      teamName: 'TiFo FC',
      competitionLocationProvince: '福建省',
      competitionLocationCity: '厦门市',
      competitionName: '厦门城市联赛',
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        competitionLocationProvince: '福建省',
        competitionLocationCity: '厦门市',
        competitionName: '厦门城市联赛',
      }),
    });
    expect(assertTextSafe).toHaveBeenCalledWith(
      expect.arrayContaining(['厦门城市联赛']),
      7,
    );
  });

  it('updates participation fields without clearing legacy competition data', async () => {
    const update = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      teamProfile: {
        findUnique: jest.fn().mockResolvedValue({ id: 1 }),
        updateMany: update,
      },
    };
    Object.assign(prisma, { $transaction: jest.fn((callback: any) => callback(prisma)) });
    const service = createTeamService(
      prisma as never,
      { assertTextSafe: jest.fn() } as never,
    );

    await service.updateMyProfile(7, {
      teamName: 'TiFo FC',
      competitionLocationProvince: '福建省',
      competitionLocationCity: '厦门市',
      competitionName: '厦门城市联赛',
    });

    expect(update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: expect.objectContaining({
        competitions: undefined,
        customCompetition: undefined,
        competitionLocationProvince: '福建省',
        competitionLocationCity: '厦门市',
        competitionName: '厦门城市联赛',
      }),
    });
  });

  it('clears participation info when the client sends null', async () => {
    const update = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      teamProfile: {
        findUnique: jest.fn().mockResolvedValue({ id: 1 }),
        updateMany: update,
      },
    };
    Object.assign(prisma, { $transaction: jest.fn((callback: any) => callback(prisma)) });
    const service = createTeamService(
      prisma as never,
      { assertTextSafe: jest.fn() } as never,
    );

    await service.updateMyProfile(7, {
      teamName: 'TiFo FC',
      competitionLocationProvince: null,
      competitionLocationCity: null,
      competitionName: null,
    });

    expect(update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: expect.objectContaining({
        competitionLocationProvince: null,
        competitionLocationCity: null,
        competitionName: null,
      }),
    });
  });
});

describe('TeamService.findAll registration-subject filtering', () => {
  let service: TeamService;
  let findMany: jest.Mock;
  let count: jest.Mock;

  beforeEach(() => {
    findMany = jest.fn().mockResolvedValue([]);
    count = jest.fn().mockResolvedValue(0);
    const prisma = { teamProfile: { findMany, count } };
    service = createTeamService(prisma as never, { assertTextSafe: jest.fn() } as never);
  });
  const getRegistrationOr = async (filter: Partial<TeamFilterDto>) => {
    await service.findAll(filter as TeamFilterDto);
    const where = findMany.mock.calls[0][0].where;
    // The registration-subject clause is the OR branch within where.AND.
    return where.AND.find((clause: { OR?: unknown[] }) => Array.isArray(clause.OR))?.OR;
  };

  it('maps 工商主体 to both array_contains and the legacy hasBusinessEntity boolean', async () => {
    const or = await getRegistrationOr({ registrationTypes: ['工商主体'] });
    expect(or).toEqual([
      { registrationTypes: { array_contains: '工商主体' } },
      { hasBusinessEntity: true },
    ]);
  });

  it('flattens a mixed selection into a single OR-union of predicates', async () => {
    const or = await getRegistrationOr({ registrationTypes: ['俱乐部主体', '工商主体'] });
    expect(or).toEqual([
      { registrationTypes: { array_contains: '俱乐部主体' } },
      { registrationTypes: { array_contains: '工商主体' } },
      { hasBusinessEntity: true },
    ]);
  });

  it('does not add the legacy boolean for non-business registration types', async () => {
    const or = await getRegistrationOr({ registrationTypes: ['学校'] });
    expect(or).toEqual([{ registrationTypes: { array_contains: '学校' } }]);
  });

  it('supports the legacy singular registrationType param', async () => {
    const or = await getRegistrationOr({ registrationType: '工商主体' });
    expect(or).toEqual([
      { registrationTypes: { array_contains: '工商主体' } },
      { hasBusinessEntity: true },
    ]);
  });
});

describe('TeamService.findAll competition parent expansion', () => {
  const getCompetitionOr = async (
    filter: Partial<TeamFilterDto>,
    childrenIds: number[],
  ) => {
    const teamFindMany = jest.fn().mockResolvedValue([]);
    const competitionFindMany = jest
      .fn()
      .mockResolvedValue(childrenIds.map((id) => ({ id })));
    const prisma = {
      teamProfile: { findMany: teamFindMany, count: jest.fn().mockResolvedValue(0) },
      competition: { findMany: competitionFindMany },
    };
    const service = createTeamService(prisma as never, { assertTextSafe: jest.fn() } as never);
    await service.findAll(filter as TeamFilterDto);
    const where = teamFindMany.mock.calls[0][0].where;
    return { competitionFindMany, or: where.AND.find((c: { OR?: unknown[] }) => Array.isArray(c.OR))?.OR };
  };

  it('expands a selected parent to include its children', async () => {
    const { competitionFindMany, or } = await getCompetitionOr({ competitions: [1] }, [2, 3]);
    expect(competitionFindMany).toHaveBeenCalledWith({
      where: { parentId: { in: [1] } },
      select: { id: true },
    });
    expect(or).toEqual([
      { competitions: { array_contains: 1 } },
      { competitions: { array_contains: 2 } },
      { competitions: { array_contains: 3 } },
    ]);
  });

  it('keeps a childless competition selectable without duplicating ids', async () => {
    const { or } = await getCompetitionOr({ competitions: [5] }, []);
    expect(or).toEqual([{ competitions: { array_contains: 5 } }]);
  });

  it('supports the legacy singular competition param', async () => {
    const { or } = await getCompetitionOr({ competition: '7' }, []);
    expect(or).toEqual([{ competitions: { array_contains: 7 } }]);
  });
});

describe('TeamService.findAll competition name resolution', () => {
  it('maps competition IDs to names and passes through unknown values', async () => {
    const teamFindMany = jest.fn().mockResolvedValue([
      { id: 1, competitions: [10, 20] },
      { id: 2, competitions: [10, '自定义杯'] },
      { id: 3, competitions: [] },
    ]);
    const competitionFindMany = jest.fn().mockResolvedValue([
      { id: 10, name: '上海市足协杯' },
      { id: 20, name: '城市联赛' },
    ]);
    const prisma = {
      teamProfile: { findMany: teamFindMany, count: jest.fn().mockResolvedValue(3) },
      competition: { findMany: competitionFindMany },
    };
    const service = createTeamService(prisma as never, { assertTextSafe: jest.fn() } as never);

    const result = await service.findAll({} as TeamFilterDto);

    expect(competitionFindMany).toHaveBeenCalledWith({
      where: { id: { in: [10, 20] } },
      select: { id: true, name: true },
    });
    expect(result.items.map((t: { competitionNames: string[] }) => t.competitionNames)).toEqual([
      ['上海市足协杯', '城市联赛'],
      ['上海市足协杯', '自定义杯'],
      [],
    ]);
  });

  it('skips the competition query when no team carries any competition', async () => {
    const competitionFindMany = jest.fn();
    const prisma = {
      teamProfile: {
        findMany: jest.fn().mockResolvedValue([{ id: 1, competitions: [] }]),
        count: jest.fn().mockResolvedValue(1),
      },
      competition: { findMany: competitionFindMany },
    };
    const service = createTeamService(prisma as never, { assertTextSafe: jest.fn() } as never);

    const result = await service.findAll({} as TeamFilterDto);

    expect(competitionFindMany).not.toHaveBeenCalled();
    expect(result.items[0].competitionNames).toEqual([]);
  });
});

function createTeamService(prisma: any, security: any) {
  prisma.$transaction ||= jest.fn((callback: any) => callback(prisma));
  return new TeamService(prisma, security);
}
