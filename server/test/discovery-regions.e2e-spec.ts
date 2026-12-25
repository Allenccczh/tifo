import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './test-utils';

describe('Discovery multi-region filters (MySQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const prefix = `region-${randomUUID().slice(0, 8)}`;
  const userIds: number[] = [];
  const jobIds: number[] = [];
  const regions = [
    ['team', '浙江省', '杭州市'],
    ['agent', '广东省', '深圳市'],
    ['team', '广东省', '广州市'],
    ['agent', '浙江省', '宁波市'],
    ['team', '北京市', '朝阳区'],
    ['agent', '广东省', '杭州市'],
  ] as const;
  const query = (path: string, parameters: object) =>
    request(app.getHttpServer()).get(`/api/v1/${path}`).set('x-tifo-agent', '1').query(parameters);
  const search = (path: string, filters: object) =>
    request(app.getHttpServer()).post(`/api/v1/${path}/search`).set('x-tifo-agent', '1').send(filters);
  const regionParam = (...choices: { province: string; city?: string }[]) => JSON.stringify(choices);

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    for (const [index, [type, locationProvince, locationCity]] of regions.entries()) {
      const user = await prisma.user.create({ data: { openid: `${prefix}-${index}` } });
      userIds.push(user.id);
      const name = `${prefix}-${index}`;
      const common = { userId: user.id, locationProvince, locationCity, auditStatus: 1, createdAt: new Date(1700000000000 + index * 1000) };
      const team = type === 'team' ? await prisma.teamProfile.create({ data: {
        ...common, teamName: name, registrationTypes: ['俱乐部主体'], competitions: [],
      } }) : null;
      const agent = type === 'agent' ? await prisma.agentProfile.create({ data: {
        ...common, name, subjectType: 'individual', resources: [], galleryUrls: [],
      } }) : null;
      const job = await prisma.job.create({ data: {
        title: name, teamId: team?.id, agentId: agent?.id, locationProvince, locationCity,
        positions: index === 0 ? [3, 5] : [3], headcount: 1, auditStatus: 1, status: 'published', createdAt: common.createdAt,
      } });
      jobIds.push(job.id);
    }
  }, 30000);

  afterAll(async () => {
    if (!app) return;
    await prisma.job.deleteMany({ where: { id: { in: jobIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
  });

  const cityPairs = regionParam({ province: '浙江省', city: '杭州市' }, { province: '广东省', city: '深圳市' });
  const wholeAreas = regionParam({ province: '浙江省' }, { province: '北京市', city: '北京市' });
  const manyRegions = [
    { province: '浙江省', city: '杭州市' }, { province: '广东省', city: '深圳市' },
    ...Array.from({ length: 120 }, (_, index) => ({ province: '广东省', city: `地区验证城市${index}` })),
  ];
  const paths = ['jobs', 'discovery/teams-agents'] as const;

  for (const path of paths) {
    const matchingIndices = path === 'jobs' ? [1, 0] : [0, 1];
    function labels(items: any[]) {
      return items.map(item => path === 'jobs' ? item.title : item.profile.teamName ?? item.profile.name);
    }

    it(`${path} matches whole province or municipality and preserves legacy query parameters`, async () => {
      const county = await query(path, { keyword: prefix, regions: wholeAreas }).expect(200);
      const expected = path === 'jobs' ? [4, 3, 0] : [4, 0, 3];
      expect(labels(county.body.data.items)).toEqual(expected.map(i => `${prefix}-${i}`));
      const legacy = { keyword: prefix, province: '广东省', city: '深圳市' };
      expect(labels((await query(path, legacy).expect(200)).body.data.items)).toEqual([`${prefix}-1`]);
      const nationwide = await query(path, { ...legacy, regions: '[]' }).expect(200);
      expect(nationwide.body.data.items).toHaveLength(regions.length);
      expect((await query(path, { keyword: 'no-matching-location-fixture', regions: wholeAreas }).expect(200)).body.data.items).toEqual([]);
      await query(path, { regions: '[{"city":"杭州市"}]' }).expect(400);
    });

    it(`${path} filters the province and city as a pair before paginating`, async () => {
      const parameters = { keyword: prefix, regions: cityPairs, pageSize: 1 };
      const first = (await query(path, parameters).expect(200)).body.data;
      const next = path === 'jobs' ? { page: 2 } : { cursor: first.nextCursor };
      const second = (await query(path, { ...parameters, ...next }).expect(200)).body.data;
      expect(labels([...first.items, ...second.items])).toEqual(matchingIndices.map(i => `${prefix}-${i}`));
      if (path === 'jobs') expect(second.total).toBe(2);
      else {
        expect(second.nextCursor).toBeNull();
        const filters = { ...parameters, regions: JSON.parse(cityPairs) };
        const postFirst = (await search(path, filters).expect(200)).body.data;
        const postSecond = (await search(path, { ...filters, ...next }).expect(200)).body.data;
        expect(postFirst.items).toEqual(first.items);
        expect(postSecond).toEqual(second);
      }
    });

    it(`${path} carries large selections through the search body and pagination`, async () => {
      const filters = { keyword: prefix, regions: manyRegions, pageSize: 1 };
      const first = (await search(path, filters).expect(200)).body.data;
      const next = path === 'jobs' ? { page: 2 } : { cursor: first.nextCursor };
      const second = (await search(path, { ...filters, ...next }).expect(200)).body.data;
      expect(labels([...first.items, ...second.items])).toEqual(matchingIndices.map(i => `${prefix}-${i}`));
    });
  }

  it.each([0, 2, 3, 1])('applies team status %i to discovery, direct links and approved jobs', async (auditStatus) => {
    const userId = userIds[0];
    const { id } = await prisma.teamProfile.update({ where: { userId }, data: { auditStatus } });
    const filters = { keyword: `${prefix}-0` };
    const visible = auditStatus === 1;
    const count = visible ? 1 : 0;
    try {
      for (const path of ['teams', ...paths]) {
        const result = await query(path, filters).expect(200);
        expect(result.body.data.items).toHaveLength(count);
        if (path !== 'discovery/teams-agents') expect(result.body.data.total).toBe(count);
      }
      for (const path of paths) {
        const result = await search(path, { ...filters, regions: [] }).expect(200);
        expect(result.body.data.items).toHaveLength(count);
      }
      await query(`teams/${id}`, {}).expect(visible ? 200 : 403);
      expect((await query(`teams/by-user/${userId}`, {}).expect(200)).body.data.id).toBe(visible ? id : null);
      await query(`jobs/${jobIds[0]}`, {}).expect(visible ? 200 : 404);
      const legacy = request(app.getHttpServer());
      expect((await legacy.get('/api/v1/jobs').query(filters).expect(200)).body.data.total).toBe(count);
      await legacy.get(`/api/v1/jobs/${jobIds[0]}`).expect(visible ? 200 : 404);
    } finally {
      await prisma.teamProfile.update({ where: { userId }, data: { auditStatus: 1 } });
    }
  });

  it('matches both requested positions within the selected job regions', async () => {
    const result = await search('jobs', { keyword: prefix, regions: manyRegions, positionIds: [3, 5] }).expect(200);
    expect(result.body.data.items.map((job: { title: string }) => job.title)).toEqual([`${prefix}-0`]);
  });

  it('matches nationwide and province-wide team and agent profiles in city searches', async () => {
    const path = 'discovery/teams-agents';
    const filters = { keyword: prefix, regions: [{ province: '广东省', city: '珠海市' }] };
    for (const locationProvince of ['全国', '广东省', '浙江省']) {
      const data = { locationProvince, locationCity: '' };
      await prisma.teamProfile.update({ where: { userId: userIds[0] }, data });
      await prisma.agentProfile.update({ where: { userId: userIds[1] }, data });
      const result = await search(path, filters).expect(200);
      expect(result.body.data.items.map((item: { type: string }) => item.type)).toEqual(locationProvince === '浙江省' ? [] : ['team', 'agent']);
    }
  });

  it('matches team and agent job coverage before pagination while preserving legacy location queries', async () => {
    const { teamId } = await prisma.job.findUniqueOrThrow({ where: { id: jobIds[2] }, select: { teamId: true } });
    const { agentId } = await prisma.job.findUniqueOrThrow({ where: { id: jobIds[1] }, select: { agentId: true } });
    const keyword = `${prefix}-coverage`;
    const fixtures = [
      ['none', null, null],
      ['elsewhere', '浙江省', null],
      ['province', '广东省', ''],
      ['province-null', '广东省', null],
      ['national', '全国', ''],
      ['municipality', '北京市', ''],
      ['neighbor', '广东省', '深圳市'],
      ['city', '广东省', '广州市'],
      ['agent-location', '广东省', ''],
      ['agent-national', '全国', ''],
    ] as const;
    for (const [index, [label, locationProvince, locationCity]] of fixtures.entries()) {
      const owner = label.startsWith('agent-') ? { agentId } : { teamId };
      const { id } = await prisma.job.create({ data: {
        ...owner, title: `${keyword}-${label}`, locationProvince, locationCity,
        positions: [3], headcount: 1, status: 'published', auditStatus: 1,
        createdAt: new Date(1700000000000 + index * 1000),
      } });
      jobIds.push(id);
    }

    const labels = (response: request.Response) => response.body.data.items.map(({ title }: { title: string }) => title.slice(keyword.length + 1));
    const city = { province: '广东省', city: '广州市' };
    const filters = { keyword, regions: [city], pageSize: 2 };
    const first = await search('jobs', filters).expect(200);
    const second = await search('jobs', { ...filters, page: 2 }).expect(200);
    expect(labels(first)).toEqual(['agent-national', 'agent-location']);
    expect(labels(second)).toEqual(['city', 'national']);
    expect(labels(await search('jobs', { ...filters, page: 3 }).expect(200))).toEqual(['province-null', 'province']);
    expect(second.body.data.total).toBe(6);
    expect(labels(await query('jobs', { keyword, regions: regionParam({ province: '广东省' }) }).expect(200)))
      .toEqual(['agent-national', 'agent-location', 'city', 'neighbor', 'national', 'province-null', 'province']);
    expect(labels(await search('jobs', { keyword, regions: [{ province: '北京市', city: '朝阳区' }] }).expect(200)))
      .toEqual(['agent-national', 'municipality', 'national']);
    expect(labels(await query('jobs', { keyword, ...city }).expect(200))).toEqual(['city']);
    expect((await search('jobs', { keyword, regions: [] }).expect(200)).body.data.total).toBe(fixtures.length);
  });
});
