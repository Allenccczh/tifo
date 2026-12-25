import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PlayerService } from '../src/modules/player/player.service';
import { TeamService } from '../src/modules/team/team.service';

// Freeze only the request clock; MySQL timers and the real ranking queries remain live.
jest.mock('../src/common/utils/discovery-ranking', () => {
  const actual = jest.requireActual('../src/common/utils/discovery-ranking');
  return { ...actual, rankedProfilePage: (page: number, size: number, count: unknown, find: unknown) => actual.rankedProfilePage(page, size, count, find, new Date('2026-11-16T04:00:00Z')) };
});

describe('discovery ordering and database pagination', () => {
  const db = new PrismaClient();
  const now = new Date('2026-11-16T04:00:00Z');
  const day = 86400000;
  const prefix = `rank_${Date.now()}_`;
  const userIds: number[] = [];
  const ids = { player: [] as number[], team: [] as number[] };
  const agents: number[] = [];
  const agentSubjects = new Map([
    [0, 'company'], [1, 'individual'], [3, 'company'], [6, 'company'], [11, 'individual'], [12, 'company'],
  ]);
  const rankedIndices = [1, 0, 2, 3, 4, 6, 5, 7, 9, 8, 11, 10];
  const safe = { assertTextSafe: async () => {} };
  const player = new PlayerService(db as never, {} as never, safe as never);
  const team = new TeamService(db as never, safe as never);
  const cases = [
    { v: true, score: 80, active: now, age: 100 },
    { v: true, score: 80, active: now, age: 90 },
    { v: true, score: 80, active: new Date(+now - 10 * day), age: 1 },
    { v: false, score: 80, active: now, age: 2 },
    { v: true, score: 70, active: now, age: 3 },
    { v: true, score: 70, active: new Date(+now - 10 * day), age: 4 },
    { v: false, score: 71, active: new Date(+now - 5 * day), age: 4 },
    { v: false, score: 70, active: now, age: 6 },
    { v: false, score: 70, active: new Date(+now - day), age: 100 },
    { v: false, score: 0, active: new Date(+now - 3 * day), age: 99 },
    { v: false, score: 70, active: new Date(+now - 3 * day - 1), age: 0.6 },
    { v: false, score: 0, active: null, age: 0.5 },
    { v: true, score: 100, active: now, age: 0, hidden: true },
  ];
  beforeAll(async () => {
    for (const [index, row] of cases.entries()) {
      const user = await db.user.create({ data: { openid: `${prefix}${index}`, lastActiveAt: row.active } });
      userIds.push(user.id);
      const common = { userId: user.id, isVerified: row.v, profileScore: row.score, createdAt: new Date(+now - row.age * day), auditStatus: row.hidden ? 3 : 0 };
      ids.player.push((await db.playerProfile.create({ data: { ...common, realName: prefix + index, nationality: '中国', idNumber: '', gender: 1, birthDate: new Date('2000-01-01'), height: 180, weight: 75, preferredFoot: '右脚', hukouProvince: '排序省', matchTypes: [] } })).id);
      const tiedId = index === 11 ? Math.max(
        (await db.teamProfile.aggregate({ _max: { id: true } }))._max.id ?? 0,
        (await db.agentProfile.aggregate({ _max: { id: true } }))._max.id ?? 0,
      ) + 1 : undefined;
      ids.team.push((await db.teamProfile.create({ data: {
        ...common, auditStatus: row.hidden ? 3 : 1, id: tiedId, teamName: prefix + index, locationProvince: '排序省',
        registrationTypes: [], competitions: [], hasBusinessEntity: index === 11,
        teamShortName: index === 11 ? prefix + 'short' : undefined,
      } })).id);
      const subjectType = agentSubjects.get(index);
      if (subjectType) {
        const agent = await db.agentProfile.create({ data: {
          ...common, id: tiedId, name: prefix + index, auditStatus: index === 12 ? 0 : 1,
          createdAt: index === 3 ? new Date(+common.createdAt + 3600000) : index === 0 ? now : common.createdAt,
          subjectType,
          locationProvince: '排序省', locationCity: '排序市', resources: [], galleryUrls: [],
        } });
        agents[index] = agent.id;
      }
    }
  }, 30000);
  afterAll(async () => { await db.user.deleteMany({ where: { id: { in: userIds } } }); await db.$disconnect(); });

  it.each(['player', 'team'] as const)('%s orders equal-weight tiers before pagination with null and 72h boundaries', async kind => {
    const service = kind === 'player' ? player : team;
    const expected = rankedIndices.map(index => ids[kind][index]);
    const actual: number[] = [];
    for (let page = 1; page <= 4; page++) {
      const result = await service.findAll({ keyword: prefix, page, pageSize: 3 });
      expect(result.total).toBe(12);
      expect(result.items).toHaveLength(3);
      actual.push(...result.items.map(item => item.id));
      expect(result.items.every(item => (item.user.lastActiveAt === undefined) === (kind === 'team'))).toBe(true);
    }
    expect(actual).toEqual(expected);
    expect(new Set(actual).size).toBe(12);
    const empty = await service.findAll({ keyword: prefix, page: 5, pageSize: 3 });
    expect(empty.items).toEqual([]);
    expect(empty.total).toBe(12);
  });

  it.each(['player', 'team'] as const)('%s keeps search and region filters inside every tier', async kind => {
    const service = kind === 'player' ? player : team;
    const result = await service.findAll({ keyword: prefix + '11', province: '排序省', pageSize: 20 });
    expect(result.total).toBe(1);
    expect(result.items.map(item => item.id)).toEqual([ids[kind][11]]);
    const empty = await service.findAll({ keyword: prefix, province: '无匹配省', pageSize: 20 });
    expect(empty.total).toBe(0);
    expect(empty.items).toEqual([]);
  });

  it.each([2, 7])('paginates team, company and individual buckets with page size %s', async pageSize => {
    const expected = [
      ...rankedIndices.map(index => `team:${ids.team[index]}`),
      ...[0, 3, 6, 1, 11].map(index => `agent:${agents[index]}`),
    ];
    const actual: string[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < Math.ceil(expected.length / pageSize); page++) {
      const query = { keyword: prefix, pageSize, cursor: cursor ?? undefined };
      const result = await team.findDiscovery(query, new Date(+now + page * day));
      actual.push(...result.items.map(({ type, profile }) => `${type}:${profile.id}`));
      cursor = result.nextCursor;
    }
    expect(agents[11]).toBe(ids.team[11]);
    expect(actual).toEqual(expected);
    expect(cursor).toBeNull();
  });

  it('continues an existing unranked cursor without switching its order', async () => {
    const first = await team.findDiscovery({ keyword: prefix, pageSize: 2, cursor: `${+now + 1}:1:team` }, now);
    expect(first.items.map(({ type, profile }) => [type, profile.id])).toEqual([
      ['agent', agents[0]], ['team', ids.team[11]],
    ]);
    expect(first.nextCursor).toBe(`${+now - day * 0.5}:${ids.team[11]}:team`);
    const second = await team.findDiscovery({ keyword: prefix, pageSize: 2, cursor: first.nextCursor! }, now);
    expect(second.items.map(({ type, profile }) => [type, profile.id])).toEqual([
      ['agent', agents[11]], ['team', ids.team[10]],
    ]);
  });

  it('continues an existing v2 cursor across a team and an agent with the same rank, time and ID', async () => {
    const cursor = `v2:${+now}:4:${+now - day * 0.5}:${ids.team[11]}:team`;
    const first = await team.findDiscovery({ keyword: prefix, pageSize: 1, cursor }, new Date(+now + day));
    expect(first.items.map(({ type, profile }) => [type, profile.id])).toEqual([['agent', agents[11]]]);
    expect(first.nextCursor).toBe(`v2:${+now}:4:${+now - day * 0.5}:${agents[11]}:agent`);
    const second = await team.findDiscovery({ keyword: prefix, pageSize: 1, cursor: first.nextCursor! }, now);
    expect(second.items.map(({ type, profile }) => [type, profile.id])).toEqual([['team', ids.team[10]]]);
    expect(second.nextCursor).toBeNull();
  });

  it('continues past a team to an agent with the same time and ID in the grouped order', async () => {
    const query = { keyword: prefix + '11', pageSize: 1 };
    const first = await team.findDiscovery(query, now);
    expect(first.items.map(item => item.type)).toEqual(['team']);
    const second = await team.findDiscovery({ ...query, cursor: first.nextCursor! }, now);
    expect(second.items.map(item => item.type)).toEqual(['agent']);
    expect(second.nextCursor).toBeNull();
  });

  it('uses both kinds of registration subjects, region, and the existing team short-name search', async () => {
    const result = await team.findDiscovery({
      keyword: prefix, province: '排序省', registrationTypes: ['工商主体'], agentSubjectTypes: ['company'],
    }, now);
    expect(result.items.map(({ type, profile }) => [type, profile.id])).toEqual([
      ['team', ids.team[11]], ['agent', agents[0]], ['agent', agents[3]], ['agent', agents[6]],
    ]);
    const agentOnly = await team.findDiscovery({ keyword: prefix, city: '排序市', agentSubjectTypes: ['individual'] }, now);
    expect(agentOnly.items.map(({ type, profile }) => [type, profile.id])).toEqual([['agent', agents[1]], ['agent', agents[11]]]);
    const teamOnly = await team.findDiscovery({ keyword: ` ${prefix}short `, registrationTypes: ['工商主体'] });
    expect(teamOnly.items.map(({ type, profile }) => [type, profile.id])).toEqual([['team', ids.team[11]]]);
    expect(await team.findDiscovery({ keyword: prefix, province: '无匹配省' })).toEqual({ items: [], nextCursor: null });
  });

  it('rejects dates and IDs outside the database range before querying', async () => {
    await expect(team.findDiscovery({ cursor: '999999999999999:1:team' })).rejects.toMatchObject({ status: 400 });
    await expect(team.findDiscovery({ cursor: `${+now}:4294967296:agent` })).rejects.toMatchObject({ status: 400 });
    await expect(team.findDiscovery({ cursor: `v2:${+now}:5:${+now}:1:team` })).rejects.toMatchObject({ status: 400 });
    await expect(team.findDiscovery({ cursor: `v2:${Date.UTC(9999, 11, 31, 23)}:0:${+now}:1:team` })).rejects.toMatchObject({ status: 400 });
    await expect(team.findDiscovery({ cursor: `v3:${+now}:0:${+now}:1:agent` })).rejects.toMatchObject({ status: 400 });
    await expect(team.findDiscovery({ cursor: `v2:${+now}:0:${+now}:1:company` })).rejects.toMatchObject({ status: 400 });
  });
});
