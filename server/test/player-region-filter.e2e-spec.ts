import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PlayerService } from '../src/modules/player/player.service';

describe('player multi-region database filtering', () => {
  const db = new PrismaClient();
  const service = new PlayerService(db as never, {} as never, {} as never);
  const prefix = `region_${Date.now()}_`;
  const userIds: number[] = [];
  const ids: number[] = [];
  const rows = [
    ['广东省', '广州市', false, 80],
    ['广东省', '深圳市', true, 80],
    ['浙江省', '杭州市', true, 80],
    ['浙江省', '宁波市', true, 80],
    ['江苏省', '南京市', false, 0],
    ['浙江省', '南京市', true, 80], // Deliberately mismatched: must not match 江苏省/南京市.
    ['上海市', '徐汇区', false, 0],
    ['上海市', '上海市', false, 0],
    ['广东省', '清远市', true, 80],
  ] as const;
  beforeAll(async () => {
    for (const [index, [province, city, isVerified, profileScore]] of rows.entries()) {
      const user = await db.user.create({ data: { openid: prefix + index, lastActiveAt: index === 2 ? new Date() : null } });
      userIds.push(user.id);
      ids.push((await db.playerProfile.create({ data: {
        userId: user.id, realName: prefix + index, nationality: '中国', idNumber: '', gender: 1,
        birthDate: new Date('2000-01-01'), height: 180, weight: 75, preferredFoot: '右脚', matchTypes: [],
        hukouProvince: province, hukouCity: city, isVerified, profileScore,
        residenceProvince: index === 0 ? '浙江省' : province,
        residenceCity: index === 0 ? '宁波市' : city,
        auditStatus: index === 8 ? 3 : 0, createdAt: new Date(Date.now() - (10 - index) * 86400000),
      } })).id);
    }
  }, 30000);
  afterAll(async () => { await db.user.deleteMany({ where: { id: { in: userIds } } }); await db.$disconnect(); });

  it.each(['hukou', 'residence'] as const)('applies %s OR pairs before ranking/counting and pagination', async regionType => {
    const regions = [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }, { province: '江苏省', city: '南京市' }];
    const expected = (regionType === 'hukou' ? [2, 1, 0, 4] : [2, 1, 4]).map(index => ids[index]);
    const actual: number[] = [];
    for (let page = 1; actual.length < expected.length; page++) {
      const result = await service.findAll({ keyword: prefix, regionType, regions, page, pageSize: 2, province: '忽略旧值' });
      expect(result.total).toBe(expected.length);
      expect(result.items.length).toBeGreaterThan(0);
      actual.push(...result.items.map(row => row.id));
    }
    expect(actual).toEqual(expected);
  });

  it('does not mix province and city across different selections', async () => {
    const result = await service.findAll({ keyword: prefix, regions: [{ province: '浙江省', city: '杭州市' }, { province: '江苏省', city: '南京市' }] });
    expect(result.items.map(row => row.id)).toEqual([ids[2], ids[4]]);
  });

  it.each(['hukou', 'residence'] as const)('includes both legacy and current municipality city values for %s', async regionType => {
    const result = await service.findAll({ keyword: prefix, regionType, regions: [{ province: '上海市' }] });
    expect(result.items.map(row => row.id)).toEqual([ids[7], ids[6]]);
  });

  it('keeps nationwide, no-match, and legacy single-region behavior', async () => {
    expect((await service.findAll({ keyword: prefix, regions: [], province: '忽略旧值' })).total).toBe(8);
    expect((await service.findAll({ keyword: prefix, regions: [{ province: '无记录省' }] })).total).toBe(0);
    expect((await service.findAll({ keyword: prefix, province: '广东省', city: '深圳市' })).items.map(row => row.id)).toEqual([ids[1]]);
  });
});

describe('legacy residence database filtering', () => {
  const db = new PrismaClient();
  const service = new PlayerService(db as never, {} as never, {} as never);
  const prefix = `legacy_residence_${Date.now()}_`;
  const userIds: number[] = [];
  const ids: number[] = [];
  const rows = [
    { residenceLocation: '浙江省台州市天台县' },
    { residenceLocation: '浙江省 台州市 天台县' },
    { residenceLocation: '浙江省杭州市西湖区' },
    { residenceLocation: '浙江省台州市天台县', residenceProvince: '广东省', residenceCity: '深圳市' },
    { residenceLocation: '浙江省台州市天台县', residenceProvince: '浙江省' },
    { residenceLocation: '浙江省台州市天台县', auditStatus: 3 },
    { residenceLocation: '台州市天台县' },
    { residenceLocation: '户籍浙江省台州市，常住上海市' },
  ];
  beforeAll(async () => {
    for (const [index, residence] of rows.entries()) {
      const user = await db.user.create({ data: { openid: prefix + index } });
      userIds.push(user.id);
      ids.push((await db.playerProfile.create({ data: {
        userId: user.id, realName: prefix + index, nationality: '中国', idNumber: '', gender: 1,
        birthDate: new Date('2000-01-01'), height: 180, weight: 75, preferredFoot: '右脚', matchTypes: [],
        hukouProvince: '上海市', auditStatus: 1, ...residence,
      } })).id);
    }
  }, 30000);
  afterAll(async () => { await db.user.deleteMany({ where: { id: { in: userIds } } }); await db.$disconnect(); });
  const regions = [{ province: '浙江省', city: '台州市' }];
  const sorted = (values: number[]) => [...values].sort((a, b) => a - b);

  it('includes legacy full province/city prefixes while excluding conflicting, incomplete and hidden profiles', async () => {
    const result = await service.findAll({ keyword: prefix, residenceRegions: regions });
    expect(sorted(result.items.map(row => row.id))).toEqual(sorted([ids[0], ids[1]]));
    expect(result.total).toBe(2);
    const first = await db.playerProfile.findUniqueOrThrow({ where: { id: ids[0] } });
    expect(first.residenceProvince).toBeNull();
    expect(first.residenceCity).toBeNull();
    expect(first.residenceLocation).toBe(rows[0].residenceLocation);
  });

  it('supports whole provinces, combined hukou, and both legacy request formats', async () => {
    expect((await service.findAll({ keyword: prefix, residenceRegions: [{ province: '浙江省' }] })).total).toBe(4);
    expect((await service.findAll({ keyword: prefix, residenceRegions: regions, hukouRegions: [{ province: '上海市' }] })).total).toBe(2);
    expect((await service.findAll({ keyword: prefix, residenceRegions: regions, hukouRegions: [{ province: '浙江省' }] })).total).toBe(0);
    expect((await service.findAll({ keyword: prefix, regionType: 'residence', regions })).total).toBe(2);
    expect((await service.findAll({ keyword: prefix, regionType: 'residence', province: '浙江省', city: '台州市' })).total).toBe(2);
  });

  it('counts and paginates the combined structured/legacy matches in the database', async () => {
    const first = await service.findAll({ keyword: prefix, residenceRegions: regions, pageSize: 1, page: 1 });
    const second = await service.findAll({ keyword: prefix, residenceRegions: regions, pageSize: 1, page: 2 });
    expect(first.total).toBe(2);
    expect(second.total).toBe(2);
    expect(sorted([...first.items, ...second.items].map(row => row.id))).toEqual(sorted([ids[0], ids[1]]));
  });

  it.each(['%', '_'])('treats SQL wildcard %s as literal query text', async province => {
    expect((await service.findAll({ keyword: prefix, residenceRegions: [{ province }] })).total).toBe(0);
  });
});
