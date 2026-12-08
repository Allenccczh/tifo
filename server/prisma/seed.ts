// TiFo V1.0 MVP — Database Seed
// Populates all reference/dictionary tables and one admin test user.
// Idempotent: uses upsert so it can be re-run safely.

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';

// ---------------------------------------------------------------------------
// Seed avatar helper — copies pre-made images from prisma/seed-assets/images/
// to runtime/uploads/ and returns the URL path.
// ---------------------------------------------------------------------------
const seedAssetsDir = path.resolve(__dirname, 'seed-assets');
const seedImagesDir = path.join(seedAssetsDir, 'images');

function ensureSeedAvatar(uploadsDir: string, name: string): string {
  const filename = `seed-avatar-${name}.png`;
  const src = path.join(seedImagesDir, filename);
  const dest = path.join(uploadsDir, filename);

  if (fs.existsSync(src) && !fs.existsSync(dest)) {
    fs.copyFileSync(src, dest);
  }

  return `/uploads/${filename}`;
}

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// 1. Positions (场上位置)
// ---------------------------------------------------------------------------
const positions = [
  { abbreviation: 'ST',  name: '中锋',   fullNameEn: 'Striker',               sortOrder: 1 },
  { abbreviation: 'WG',  name: '边锋',   fullNameEn: 'Winger',                sortOrder: 2 },
  { abbreviation: 'AMF', name: '前腰',   fullNameEn: 'Attacking Midfielder',  sortOrder: 3 },
  { abbreviation: 'DM',  name: '后腰',   fullNameEn: 'Defensive Midfielder',  sortOrder: 4 },
  { abbreviation: 'CB',  name: '中后卫', fullNameEn: 'Centre Back',           sortOrder: 5 },
  { abbreviation: 'FB',  name: '边后卫', fullNameEn: 'Full Back',             sortOrder: 6 },
  { abbreviation: 'WB',  name: '边翼卫', fullNameEn: 'Wing Back',             sortOrder: 7 },
  { abbreviation: 'GK',  name: '门将',   fullNameEn: 'Goalkeeper',            sortOrder: 8 },
  { abbreviation: 'SS',  name: '影锋',   fullNameEn: 'Second Striker',        sortOrder: 9 },
  { abbreviation: 'CMF', name: '中前卫', fullNameEn: 'Central Midfielder',    sortOrder: 10 },
  { abbreviation: 'WM',  name: '边前卫', fullNameEn: 'Wide Midfielder',       sortOrder: 11 },
];

// ---------------------------------------------------------------------------
// 2. Tactical Roles (战术角色)
// ---------------------------------------------------------------------------
const tacticalRoles = [
  // goalkeeper
  { name: '门将',         groupName: 'goalkeeper', sortOrder: 1 },
  { name: '门线门将',     groupName: 'goalkeeper', sortOrder: 2 },
  { name: '出球门将',     groupName: 'goalkeeper', sortOrder: 3 },
  // defender
  { name: '盯防中卫',     groupName: 'defender',   sortOrder: 4 },
  { name: '对抗中卫',     groupName: 'defender',   sortOrder: 5 },
  { name: '出球中卫',     groupName: 'defender',   sortOrder: 6 },
  { name: '补位中卫',     groupName: 'defender',   sortOrder: 7 },
  { name: '防守型边后卫', groupName: 'defender',   sortOrder: 8 },
  { name: '助攻型边后卫', groupName: 'defender',   sortOrder: 9 },
  { name: '往返翼卫',     groupName: 'defender',   sortOrder: 10 },
  { name: '内收型边卫',   groupName: 'defender',   sortOrder: 11 },
  // midfielder
  { name: '单后腰',       groupName: 'midfielder', sortOrder: 12 },
  { name: '扫荡型后腰',   groupName: 'midfielder', sortOrder: 13 },
  { name: '出球型后腰',   groupName: 'midfielder', sortOrder: 14 },
  { name: 'B to B 中场',  groupName: 'midfielder', sortOrder: 15 },
  { name: '组织型中场',   groupName: 'midfielder', sortOrder: 16 },
  { name: '前插型中场',   groupName: 'midfielder', sortOrder: 17 },
  // forward
  { name: '前场组织核心', groupName: 'forward',    sortOrder: 18 },
  { name: '影锋',         groupName: 'forward',    sortOrder: 19 },
  { name: '传统边锋',     groupName: 'forward',    sortOrder: 20 },
  { name: '内切攻击手',   groupName: 'forward',    sortOrder: 21 },
  { name: '边路爆点',     groupName: 'forward',    sortOrder: 22 },
  { name: '支点中锋',     groupName: 'forward',    sortOrder: 23 },
  { name: '突前前锋',     groupName: 'forward',    sortOrder: 24 },
  { name: '抢点前锋',     groupName: 'forward',    sortOrder: 25 },
  { name: '压迫前锋',     groupName: 'forward',    sortOrder: 26 },
  { name: '游击前锋',     groupName: 'forward',    sortOrder: 27 },
];

// ---------------------------------------------------------------------------
// 3. Role Categories (职业类别)
// ---------------------------------------------------------------------------
const roleCategories = [
  { name: '球员', enabled: true,  sortOrder: 1 },
  { name: '教练', enabled: false, sortOrder: 2 },
  { name: '医务', enabled: false, sortOrder: 3 },
  { name: '后勤', enabled: false, sortOrder: 4 },
  { name: '管理', enabled: false, sortOrder: 5 },
];

// ---------------------------------------------------------------------------
// 4. Competition Types (赛事类型)
// ---------------------------------------------------------------------------
const competitions = [
  // Leagues
  { name: '中国足球协会会员协会冠军联赛(中冠联赛)', type: 'league', level: 'national',   sortOrder: 1 },
  { name: '省级足球联赛',                           type: 'league', level: 'provincial', sortOrder: 2 },
  { name: '市级足球联赛',                           type: 'league', level: 'city',       sortOrder: 3 },
  { name: '区县级足球联赛',                         type: 'league', level: 'district',   sortOrder: 4 },
  { name: '乡镇级足球联赛',                         type: 'league', level: 'township',   sortOrder: 5 },
  // Cups
  { name: '中国足球协会杯赛(足协杯)',               type: 'cup',    level: 'national',   sortOrder: 6 },
  { name: '省级足球杯赛',                           type: 'cup',    level: 'provincial', sortOrder: 7 },
  { name: '市级足球杯赛',                           type: 'cup',    level: 'city',       sortOrder: 8 },
  { name: '区县级足球杯赛',                         type: 'cup',    level: 'district',   sortOrder: 9 },
  { name: '乡镇级足球杯赛',                         type: 'cup',    level: 'township',   sortOrder: 10 },
  { name: '自主品牌杯赛',                           type: 'cup',    level: 'brand',      sortOrder: 11 },
  // Regional grouping parent (demo): aggregates several 上海 local competitions.
  { name: '上海本地赛事',                           type: 'league', level: 'city',       sortOrder: 12 },
];

// Child competitions referencing parent by name (resolved at seed time).
const competitionChildren = [
  // 省级足球联赛 sub-tournaments
  { name: '江苏省城市足球联赛(苏超)', type: 'league', level: 'provincial', parentName: '省级足球联赛', sortOrder: 20 },
  { name: '广东省足球超级联赛(粤超)', type: 'league', level: 'provincial', parentName: '省级足球联赛', sortOrder: 21 },
  { name: '北京市足球超级联赛(京超)', type: 'league', level: 'provincial', parentName: '省级足球联赛', sortOrder: 22 },
  // 市级足球联赛 sub-tournaments
  { name: '苏州市足球超级联赛',       type: 'league', level: 'city',       parentName: '市级足球联赛', sortOrder: 30 },
  { name: '南京市足球超级联赛',       type: 'league', level: 'city',       parentName: '市级足球联赛', sortOrder: 31 },
  // 上海本地赛事 sub-tournaments (demo grouping spanning league & cup)
  { name: '上海市足协杯',             type: 'cup',    level: 'city',       parentName: '上海本地赛事', sortOrder: 40 },
  { name: '浦东新区足球联赛',         type: 'league', level: 'district',   parentName: '上海本地赛事', sortOrder: 41 },
  { name: '上海周末业余联赛',         type: 'league', level: 'city',       parentName: '上海本地赛事', sortOrder: 42 },
];

// ---------------------------------------------------------------------------
// 5. Card Templates (状态图模板)
// ---------------------------------------------------------------------------
const cardTemplates = [
  {
    name: '暗夜简约',
    sortOrder: 1,
    configJson: {
      bgColor: '#1a1a2e',
      titleColor: '#e0e0e0',
      statColor: '#b0b0b0',
      accentColor: '#e94560',
      layout: {
        name:       { x: 40, y: 60,  fontSize: 28, align: 'left' },
        positions:  { x: 40, y: 100, fontSize: 16 },
        stats:      { x: 40, y: 140, lineHeight: 24 },
        highlights: { x: 40, y: 300, lineHeight: 22 },
        qrCode:     { x: 260, y: 60, size: 80 },
      },
    },
  },
  {
    name: '清新运动',
    sortOrder: 2,
    configJson: {
      bgColor: '#f0f4f8',
      titleColor: '#1a1a2e',
      statColor: '#3a3a5a',
      accentColor: '#0097a7',
      layout: {
        name:       { x: 40, y: 60,  fontSize: 28, align: 'left' },
        positions:  { x: 40, y: 100, fontSize: 16 },
        stats:      { x: 40, y: 140, lineHeight: 24 },
        highlights: { x: 40, y: 300, lineHeight: 22 },
        qrCode:     { x: 260, y: 60, size: 80 },
      },
    },
  },
  {
    name: '黑曜荧光',
    sortOrder: 3,
    configJson: {
      bgColor: '#000000',
      titleColor: '#FFFFFF',
      statColor: '#CCFF66',
      accentColor: '#FF3399',
      layout: {
        name:       { x: 40, y: 60,  fontSize: 28, align: 'left' },
        positions:  { x: 40, y: 100, fontSize: 16 },
        stats:      { x: 40, y: 140, lineHeight: 24 },
        highlights: { x: 40, y: 300, lineHeight: 22 },
        qrCode:     { x: 260, y: 60, size: 80 },
      },
    },
  },
];

// ---------------------------------------------------------------------------
// Main seed function
// ---------------------------------------------------------------------------
async function main() {
  console.log('Seeding TiFo reference data...');

  // Ensure uploads directory exists for seed avatars
  const uploadsDir = path.resolve(__dirname, '..', 'runtime', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  // --- Positions ---
  for (const p of positions) {
    await prisma.position.upsert({
      where: { abbreviation: p.abbreviation },
      update: { name: p.name, fullNameEn: p.fullNameEn, sortOrder: p.sortOrder, enabled: true },
      create: { name: p.name, abbreviation: p.abbreviation, fullNameEn: p.fullNameEn, sortOrder: p.sortOrder, enabled: true },
    });
  }
  console.log(`  ✓ ${positions.length} positions upserted`);

  // --- Tactical Roles ---
  // TacticalRole has no unique constraint beyond id, so we match on name + groupName
  // via a raw findFirst / upsert-by-id pattern.
  for (const tr of tacticalRoles) {
    const existing = await prisma.tacticalRole.findFirst({
      where: { name: tr.name, groupName: tr.groupName },
    });
    if (existing) {
      await prisma.tacticalRole.update({
        where: { id: existing.id },
        data: { sortOrder: tr.sortOrder, enabled: true },
      });
    } else {
      await prisma.tacticalRole.create({
        data: { name: tr.name, groupName: tr.groupName, sortOrder: tr.sortOrder, enabled: true },
      });
    }
  }
  console.log(`  ✓ ${tacticalRoles.length} tactical roles upserted`);

  // --- Role Categories ---
  for (const rc of roleCategories) {
    const existing = await prisma.roleCategory.findFirst({
      where: { name: rc.name },
    });
    if (existing) {
      await prisma.roleCategory.update({
        where: { id: existing.id },
        data: { enabled: rc.enabled, sortOrder: rc.sortOrder },
      });
    } else {
      await prisma.roleCategory.create({
        data: { name: rc.name, enabled: rc.enabled, sortOrder: rc.sortOrder },
      });
    }
  }
  console.log(`  ✓ ${roleCategories.length} role categories upserted`);

  // --- Competitions ---
  for (const c of competitions) {
    const existing = await prisma.competition.findFirst({
      where: { name: c.name, type: c.type },
    });
    if (existing) {
      await prisma.competition.update({
        where: { id: existing.id },
        data: { level: c.level, sortOrder: c.sortOrder, enabled: true, parentId: null },
      });
    } else {
      await prisma.competition.create({
        data: { name: c.name, type: c.type, level: c.level, sortOrder: c.sortOrder, enabled: true },
      });
    }
  }
  for (const c of competitionChildren) {
    const parent = await prisma.competition.findFirst({ where: { name: c.parentName } });
    if (!parent) continue;
    const existing = await prisma.competition.findFirst({ where: { name: c.name, type: c.type } });
    if (existing) {
      await prisma.competition.update({
        where: { id: existing.id },
        data: { level: c.level, sortOrder: c.sortOrder, enabled: true, parentId: parent.id },
      });
    } else {
      await prisma.competition.create({
        data: { name: c.name, type: c.type, level: c.level, sortOrder: c.sortOrder, enabled: true, parentId: parent.id },
      });
    }
  }
  console.log(`  ✓ ${competitions.length + competitionChildren.length} competitions upserted`);

  // --- Card Templates ---
  for (const ct of cardTemplates) {
    const existing = await prisma.cardTemplate.findFirst({
      where: { name: ct.name },
    });
    if (existing) {
      await prisma.cardTemplate.update({
        where: { id: existing.id },
        data: { configJson: ct.configJson, sortOrder: ct.sortOrder, enabled: true },
      });
    } else {
      await prisma.cardTemplate.create({
        data: { name: ct.name, configJson: ct.configJson, sortOrder: ct.sortOrder, enabled: true },
      });
    }
  }
  console.log(`  ✓ ${cardTemplates.length} card templates upserted`);

  // --- Admin Test User ---
  const adminPhone = process.env.ADMIN_PHONE || '13800000000';
  const adminPassword = '123456';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
  const adminAvatar = ensureSeedAvatar(uploadsDir, 'admin');
  const adminUser = await prisma.user.upsert({
    where: { openid: 'admin_test_openid' },
    update: { phone: adminPhone, password: adminPasswordHash, userType: 9, nickname: '管理员', isActive: true, avatarUrl: adminAvatar },
    create: { openid: 'admin_test_openid', phone: adminPhone, password: adminPasswordHash, userType: 9, nickname: '管理员', isActive: true, avatarUrl: adminAvatar },
  });
  await prisma.userRole.upsert({
    where: { userId_role: { userId: adminUser.id, role: 'admin' } },
    update: {},
    create: { userId: adminUser.id, role: 'admin' },
  });
  console.log(`  ✓ Admin test user upserted (phone: ${adminPhone}, password: ${adminPassword})`);

  // -------------------------------------------------------------------------
  // 6a. Mock Players (虚构球员数据)
  // -------------------------------------------------------------------------
  const mockPlayers = [
    { openid: 'mock_player_001', name: '陈伟明', province: '广东', city: '深圳', position: 'ST', height: 180, weight: 75, career: '深圳雷霆' },
    { openid: 'mock_player_002', name: '王磊',   province: '北京', city: '北京', position: 'CMF', height: 175, weight: 70, career: '北京猎人' },
    { openid: 'mock_player_003', name: '张浩宇', province: '上海', city: '上海', position: 'GK', height: 188, weight: 85, career: '上海联队' },
    { openid: 'mock_player_004', name: '李俊杰', province: '广东', city: '广州', position: 'CB', height: 183, weight: 80, career: '广州星火' },
    { openid: 'mock_player_005', name: '刘子豪', province: '四川', city: '成都', position: 'WG', height: 172, weight: 65, career: '成都荣耀' },
    { openid: 'mock_player_006', name: '赵阳',   province: '浙江', city: '杭州', position: 'DM', height: 178, weight: 73, career: '杭州飞鹰' },
    { openid: 'mock_player_007', name: '孙浩然', province: '湖北', city: '武汉', position: 'ST', height: 182, weight: 78, career: '武汉闪电' },
    { openid: 'mock_player_008', name: '吴天宇', province: '江苏', city: '南京', position: 'FB', height: 174, weight: 68, career: '南京翔龙' },
    { openid: 'mock_player_009', name: '周明远', province: '山东', city: '济南', position: 'CB', height: 185, weight: 82, career: '济南铁卫' },
    { openid: 'mock_player_010', name: '徐俊',   province: '广东', city: '深圳', position: 'WG', height: 170, weight: 63, career: '深圳速度' },
  ];

  // Build lookup maps
  const positionMap = new Map<string, number>();
  const allPositions = await prisma.position.findMany();
  for (const p of allPositions) positionMap.set(p.abbreviation, p.id);

  const tacticalRoleMap = new Map<string, number>();
  const allRoles = await prisma.tacticalRole.findMany();
  for (const r of allRoles) tacticalRoleMap.set(r.name, r.id);

  for (let i = 0; i < mockPlayers.length; i++) {
    const mp = mockPlayers[i];
    const playerAvatar = ensureSeedAvatar(uploadsDir, `player-${String(i + 1).padStart(3, '0')}`);
    const user = await prisma.user.upsert({
      where: { openid: mp.openid },
      update: { nickname: mp.name, userType: 1, isActive: true, avatarUrl: playerAvatar },
      create: { openid: mp.openid, nickname: mp.name, userType: 1, isActive: true, avatarUrl: playerAvatar },
    });

    const existing = await prisma.playerProfile.findUnique({ where: { userId: user.id } });
    if (!existing) {
      const profile = await prisma.playerProfile.create({
        data: {
          userId: user.id,
          realName: mp.name,
          nationality: '中国',
          idNumber: `M${String(i + 1).padStart(17, '0')}`,
          gender: 1,
          birthDate: new Date(`199${i % 10}-0${(i % 9) + 1}-15`),
          height: mp.height,
          weight: mp.weight,
          preferredFoot: i % 3 === 0 ? '左脚' : '右脚',
          hukouProvince: mp.province,
          hukouCity: mp.city,
          matchTypes: JSON.stringify(['业余', '职业']),
          careerStatus: i % 2 === 0 ? '现役' : '前职业',
          latestTeam: mp.career,
          proHighlights: [`效力${mp.career}期间表现出色，多次获得最佳球员称号。`],
          availabilityTypes: JSON.stringify(['转会', '租借']),
          auditStatus: 1,
        },
      });

      const posId = positionMap.get(mp.position);
      if (posId) {
        await prisma.playerPositionRelation.create({
          data: { playerId: profile.id, positionId: posId },
        });
      }

      await prisma.playerCareer.create({
        data: {
          playerId: profile.id,
          category: 'amateur',
          teamName: mp.career,
          startDate: new Date('2020-01-01'),
          endDate: null,
          appearances: 20 + i * 5,
          honors: i % 2 === 0 ? '联赛最佳射手' : null,
          sortOrder: 0,
        },
      });
    }
  }
  console.log(`  ✓ ${mockPlayers.length} mock players upserted`);

  // -------------------------------------------------------------------------
  // 6b. Login Test Player (手机号登录测试账号)
  // -------------------------------------------------------------------------
  const testPlayerPhone = '13800000001';
  const testPlayerPassword = '123456';
  const testPlayerPasswordHash = await bcrypt.hash(testPlayerPassword, 10);
  const testPlayerAvatar = ensureSeedAvatar(uploadsDir, 'player-001');
  const testPlayerUser = await prisma.user.upsert({
    where: { openid: `phone_${testPlayerPhone}` },
    update: {
      phone: testPlayerPhone,
      password: testPlayerPasswordHash,
      nickname: '测试球员',
      userType: 1,
      isActive: true,
      avatarUrl: testPlayerAvatar,
    },
    create: {
      openid: `phone_${testPlayerPhone}`,
      phone: testPlayerPhone,
      password: testPlayerPasswordHash,
      nickname: '测试球员',
      userType: 1,
      isActive: true,
      avatarUrl: testPlayerAvatar,
    },
  });

  const testPlayerProfileData = {
    realName: '测试球员',
    nationality: '中国',
    idNumber: 'T13800000001000001',
    gender: 1,
    birthDate: new Date('1998-05-12'),
    height: 181,
    weight: 76,
    preferredFoot: '右脚',
    hukouProvince: '广东',
    hukouCity: '深圳',
    hukouDistrict: '南山区',
    hukouStreet: '粤海街道',
    residenceLocation: '深圳',
    currentLocations: ['广东', '深圳'],
    educationStatus: '本科',
    educationDetail: '深圳大学 体育教育专业',
    socialInsurance: '有',
    insuranceLocation: '广东深圳',
    propertyLocations: ['广东深圳'],
    matchTypes: ['11人制', '8人制', '5人制'],
    careerStatus: '现役',
    lastContractEnd: new Date('2026-12-31'),
    playedLastYear: true,
    latestTeam: '深圳雷霆',
    nationalTeamExp: ['国青集训'],
    proLeagues: ['中冠联赛', '省级足球联赛'],
    proHighlights: ['2025 赛季代表深圳雷霆出场 28 次，贡献 12 球 8 助攻。'],
    amateurHighlights: ['多次参加城市超级联赛并获得最佳球员。'],
    campusHighlights: ['大学联赛华南赛区冠军主力前锋。'],
    availabilityTypes: ['转会', '租借', '试训'],
    socialQrUrl: testPlayerAvatar,
    auditStatus: 1,
    rejectReason: null,
  };

  const testPlayerProfile = await prisma.playerProfile.upsert({
    where: { userId: testPlayerUser.id },
    update: testPlayerProfileData,
    create: { userId: testPlayerUser.id, ...testPlayerProfileData },
  });

  await prisma.playerPositionRelation.deleteMany({ where: { playerId: testPlayerProfile.id } });
  for (const position of ['ST', 'WG', 'AMF']) {
    const positionId = positionMap.get(position);
    if (positionId) {
      await prisma.playerPositionRelation.create({ data: { playerId: testPlayerProfile.id, positionId } });
    }
  }

  await prisma.playerTacticalRoleRelation.deleteMany({ where: { playerId: testPlayerProfile.id } });
  for (const tacticalRole of ['突前前锋', '内切攻击手', '前场组织核心']) {
    const tacticalRoleId = tacticalRoleMap.get(tacticalRole);
    if (tacticalRoleId) {
      await prisma.playerTacticalRoleRelation.create({ data: { playerId: testPlayerProfile.id, tacticalRoleId } });
    }
  }

  await prisma.playerCareer.deleteMany({ where: { playerId: testPlayerProfile.id } });
  await prisma.playerCareer.createMany({
    data: [
      {
        playerId: testPlayerProfile.id,
        category: 'professional',
        teamName: '深圳雷霆',
        startDate: new Date('2024-01-01'),
        endDate: null,
        appearances: 28,
        honors: '2025 赛季队内最佳射手',
        sortOrder: 0,
      },
      {
        playerId: testPlayerProfile.id,
        category: 'campus',
        teamName: '深圳大学',
        startDate: new Date('2018-09-01'),
        endDate: new Date('2022-06-30'),
        appearances: 46,
        honors: '华南赛区冠军',
        sortOrder: 1,
      },
    ],
  });
  console.log(`  ✓ Login test player upserted (phone: ${testPlayerPhone}, password: ${testPlayerPassword})`);

  // -------------------------------------------------------------------------
  // 6c. Fixture Players (真实球员数据)
  // -------------------------------------------------------------------------
  const fixturePlayers: Array<{
    openid: string; name: string; nameCn: string; nationality: string;
    gender: number; birthDate: string; height: number; weight: number;
    preferredFoot: string; positions: string[]; tacticalRoles: string[];
    avatar: string; career: Array<{ category: string; teamName: string;
    startDate: string; endDate: string | null; appearances: number; honors?: string }>;
    highlights: string;
  }> = JSON.parse(fs.readFileSync(path.join(seedAssetsDir, 'fixtures', 'players.json'), 'utf-8'));

  for (const fp of fixturePlayers) {
    const playerAvatar = ensureSeedAvatar(uploadsDir, fp.avatar.replace('seed-avatar-', '').replace('.png', ''));
    const user = await prisma.user.upsert({
      where: { openid: fp.openid },
      update: { nickname: fp.nameCn, userType: 1, isActive: true, avatarUrl: playerAvatar },
      create: { openid: fp.openid, nickname: fp.nameCn, userType: 1, isActive: true, avatarUrl: playerAvatar },
    });

    const existing = await prisma.playerProfile.findUnique({ where: { userId: user.id } });
    if (!existing) {
      const latestCareer = fp.career[0];
      const profile = await prisma.playerProfile.create({
        data: {
          userId: user.id,
          realName: fp.nameCn,
          nationality: fp.nationality,
          idNumber: `F${String(fixturePlayers.indexOf(fp) + 1).padStart(17, '0')}`,
          gender: fp.gender,
          birthDate: new Date(fp.birthDate),
          height: fp.height,
          weight: fp.weight,
          preferredFoot: fp.preferredFoot,
          hukouProvince: fp.nationality,
          matchTypes: JSON.stringify(['职业']),
          careerStatus: '现役',
          latestTeam: latestCareer.teamName,
          proHighlights: [fp.highlights],
          availabilityTypes: JSON.stringify(['转会']),
          auditStatus: 1,
        },
      });

      // Add positions
      for (const posAbbr of fp.positions) {
        const posId = positionMap.get(posAbbr);
        if (posId) {
          await prisma.playerPositionRelation.create({
            data: { playerId: profile.id, positionId: posId },
          });
        }
      }

      // Add tactical roles
      for (const roleName of fp.tacticalRoles) {
        const roleId = tacticalRoleMap.get(roleName);
        if (roleId) {
          await prisma.playerTacticalRoleRelation.create({
            data: { playerId: profile.id, tacticalRoleId: roleId },
          });
        }
      }

      // Add career records
      for (let i = 0; i < fp.career.length; i++) {
        const c = fp.career[i];
        await prisma.playerCareer.create({
          data: {
            playerId: profile.id,
            category: c.category,
            teamName: c.teamName,
            startDate: new Date(c.startDate),
            endDate: c.endDate ? new Date(c.endDate) : null,
            appearances: c.appearances,
            honors: c.honors ?? null,
            sortOrder: i,
          },
        });
      }
    }
  }
  console.log(`  ✓ ${fixturePlayers.length} fixture players upserted`);

  // -------------------------------------------------------------------------
  // 7a. Mock Teams (虚构球队数据)
  // -------------------------------------------------------------------------
  const mockTeams = [
    { openid: 'mock_team_001', teamName: '深圳雷霆足球俱乐部', shortName: '雷霆',   province: '广东', city: '深圳', founded: 2015, regType: '社会团体', desc: '深圳本土强队，多次夺得深圳业余联赛冠军。' },
    { openid: 'mock_team_002', teamName: '北京猎人体育',         shortName: '猎人',   province: '北京', city: '北京', founded: 2012, regType: '有限公司', desc: '北京老牌业余俱乐部，参加北京超级联赛十余年。' },
    { openid: 'mock_team_003', teamName: '上海联合足球队',       shortName: '联合',   province: '上海', city: '上海', founded: 2018, regType: '社会团体', desc: '上海市足球协会注册球队，参加上甲联赛。' },
    { openid: 'mock_team_004', teamName: '广州星火足球俱乐部',   shortName: '星火',   province: '广东', city: '广州', founded: 2010, regType: '有限公司', desc: '广州地区知名业余豪门，拥有完善的梯队体系。' },
    { openid: 'mock_team_005', teamName: '成都荣耀足球',         shortName: '荣耀',   province: '四川', city: '成都', founded: 2019, regType: '社会团体', desc: '成都新兴球队，以技术流著称，主打传控。' },
    { openid: 'mock_team_006', teamName: '杭州飞鹰体育',         shortName: '飞鹰',   province: '浙江', city: '杭州', founded: 2016, regType: '有限公司', desc: '浙江省业余联赛参赛队，拥有大量在校大学生球员。' },
    { openid: 'mock_team_007', teamName: '武汉闪电足球队',       shortName: '闪电',   province: '湖北', city: '武汉', founded: 2014, regType: '社会团体', desc: '武汉市业余联赛强队，主场武汉工人体育场。' },
    { openid: 'mock_team_008', teamName: '南京翔龙体育俱乐部',   shortName: '翔龙',   province: '江苏', city: '南京', founded: 2017, regType: '有限公司', desc: '南京最具潜力的新兴俱乐部，连续三年升级。' },
  ];

  for (let i = 0; i < mockTeams.length; i++) {
    const mt = mockTeams[i];
    const teamAvatar = ensureSeedAvatar(uploadsDir, `team-${String(i + 1).padStart(3, '0')}`);
    const teamLogo = ensureSeedAvatar(uploadsDir, `team-logo-${String(i + 1).padStart(3, '0')}`);
    const user = await prisma.user.upsert({
      where: { openid: mt.openid },
      update: { nickname: mt.teamName, userType: 2, isActive: true, avatarUrl: teamAvatar },
      create: { openid: mt.openid, nickname: mt.teamName, userType: 2, isActive: true, avatarUrl: teamAvatar },
    });

    const existing = await prisma.teamProfile.findUnique({ where: { userId: user.id } });
    if (existing) {
      await prisma.teamProfile.update({
        where: { userId: user.id },
        data: { logoUrl: teamLogo },
      });
    } else {
      await prisma.teamProfile.create({
        data: {
          userId: user.id,
          teamName: mt.teamName,
          teamShortName: mt.shortName,
          foundedYear: mt.founded,
          locationProvince: mt.province,
          locationCity: mt.city,
          registrationTypes: JSON.stringify([mt.regType]),
          hasBusinessEntity: mt.regType === '有限公司',
          competitions: JSON.stringify(['省级足球联赛', '市级足球联赛']),
          description: mt.desc,
          logoUrl: teamLogo,
          auditStatus: 1,
        },
      });
    }
  }
  console.log(`  ✓ ${mockTeams.length} mock teams upserted`);

  // -------------------------------------------------------------------------
  // 7b. Login Test Team (手机号登录测试账号)
  // -------------------------------------------------------------------------
  const testTeamPhone = '13800000002';
  const testTeamPassword = '123456';
  const testTeamPasswordHash = await bcrypt.hash(testTeamPassword, 10);
  const testTeamAvatar = ensureSeedAvatar(uploadsDir, 'team-001');
  const testTeamLogo = ensureSeedAvatar(uploadsDir, 'team-logo-001');
  const testTeamUser = await prisma.user.upsert({
    where: { openid: `phone_${testTeamPhone}` },
    update: {
      phone: testTeamPhone,
      password: testTeamPasswordHash,
      nickname: '测试球队',
      userType: 2,
      isActive: true,
      avatarUrl: testTeamAvatar,
    },
    create: {
      openid: `phone_${testTeamPhone}`,
      phone: testTeamPhone,
      password: testTeamPasswordHash,
      nickname: '测试球队',
      userType: 2,
      isActive: true,
      avatarUrl: testTeamAvatar,
    },
  });

  const testTeamProfileData = {
    teamName: '测试球队足球俱乐部',
    teamShortName: '测试球队',
    formerNames: ['测试联队', '02测试俱乐部'],
    logoUrl: testTeamLogo,
    foundedYear: 2016,
    homeStadium: '深圳湾体育中心',
    locationProvince: '广东',
    locationCity: '深圳',
    locationDistrict: '南山区',
    locationStreet: '粤海街道',
    registrationTypes: ['有限公司', '社会团体'],
    hasBusinessEntity: true,
    businessLicenseUrl: testTeamLogo,
    competitions: ['省级足球联赛', '市级足球联赛', '自主品牌杯赛'],
    competitionLocationProvince: '广东省',
    competitionLocationCity: '深圳市',
    competitionName: '深圳城市足球联赛',
    description: '用于本地登录、球队资料、招募和审核流程测试的完整球队账号。',
    socialQrUrl: testTeamAvatar,
    galleryUrls: [testTeamLogo, testTeamAvatar],
    auditStatus: 1,
    rejectReason: null,
  };

  const testTeamProfile = await prisma.teamProfile.upsert({
    where: { userId: testTeamUser.id },
    update: testTeamProfileData,
    create: { userId: testTeamUser.id, ...testTeamProfileData },
  });
  console.log(`  ✓ Login test team upserted (phone: ${testTeamPhone}, password: ${testTeamPassword})`);

  const testProfileViewWhere = {
    viewerId: testTeamUser.id,
    viewerRole: 'team',
    targetId: testPlayerProfile.id,
    targetType: 'player',
  };
  await prisma.profileView.deleteMany({
    where: {
      ...testProfileViewWhere,
    },
  });
  await prisma.profileView.create({ data: testProfileViewWhere });

  const testJobTitle = '测试球队招募前场攻击手';
  const testJobPositions = ['ST', 'WG', 'AMF']
    .map((position) => positionMap.get(position))
    .filter((positionId): positionId is number => typeof positionId === 'number');
  const testJobData = {
    teamId: testTeamProfile.id,
    title: testJobTitle,
    positions: testJobPositions,
    headcount: 2,
    salaryMin: 8000,
    salaryMax: 15000,
    salaryUnit: 'month',
    locationProvince: '广东',
    locationCity: '深圳',
    requirements: '18-28岁，前场多面手优先；具备省市级赛事经历，能参加每周3次合练。',
    description: '测试球队发布的招募信息，用于验证球队端发布、球员端浏览和投递简历流程。',
    matchId: null,
    deadline: new Date('2026-12-31T15:59:59.000Z'),
    status: 'published',
    auditStatus: 1,
    rejectReason: null,
  };
  const existingTestJob = await prisma.job.findFirst({
    where: { teamId: testTeamProfile.id, title: testJobTitle },
  });
  const testJob = existingTestJob
    ? await prisma.job.update({ where: { id: existingTestJob.id }, data: testJobData })
    : await prisma.job.create({ data: testJobData });
  console.log(`  ✓ Login test team job upserted (${testJobTitle})`);

  const testApplicationWhere = {
    playerId: testPlayerProfile.id,
    jobId: testJob.id,
    teamId: testTeamProfile.id,
  };
  await prisma.application.deleteMany({ where: testApplicationWhere });
  await prisma.application.create({
    data: {
      ...testApplicationWhere,
      resumeType: 'profile_link',
      viewedByTeam: false,
      status: 'pending',
      decidedAt: null,
      decisionReason: null,
      viewedByPlayer: false,
    },
  });

  // -------------------------------------------------------------------------
  // 7c. Fixture Teams (真实球队数据)
  // -------------------------------------------------------------------------
  const fixtureTeams: Array<{
    openid: string; teamName: string; teamNameCn: string; teamShortName: string;
    foundedYear: number; province: string; city: string; homeStadium: string;
    description: string; competitions: string[]; avatar: string; logo: string;
  }> = JSON.parse(fs.readFileSync(path.join(seedAssetsDir, 'fixtures', 'teams.json'), 'utf-8'));

  for (const ft of fixtureTeams) {
    const teamAvatar = ensureSeedAvatar(uploadsDir, ft.avatar.replace('seed-avatar-', '').replace('.png', ''));
    const teamLogo = ensureSeedAvatar(uploadsDir, ft.logo.replace('seed-avatar-', '').replace('.png', ''));
    const user = await prisma.user.upsert({
      where: { openid: ft.openid },
      update: { nickname: ft.teamNameCn, userType: 2, isActive: true, avatarUrl: teamAvatar },
      create: { openid: ft.openid, nickname: ft.teamNameCn, userType: 2, isActive: true, avatarUrl: teamAvatar },
    });

    const existing = await prisma.teamProfile.findUnique({ where: { userId: user.id } });
    if (existing) {
      await prisma.teamProfile.update({
        where: { userId: user.id },
        data: { logoUrl: teamLogo, homeStadium: ft.homeStadium },
      });
    } else {
      await prisma.teamProfile.create({
        data: {
          userId: user.id,
          teamName: ft.teamNameCn,
          teamShortName: ft.teamShortName,
          foundedYear: ft.foundedYear,
          locationProvince: ft.province,
          locationCity: ft.city,
          homeStadium: ft.homeStadium,
          registrationTypes: JSON.stringify(['有限公司']),
          hasBusinessEntity: true,
          competitions: JSON.stringify(ft.competitions),
          description: ft.description,
          logoUrl: teamLogo,
          auditStatus: 1,
        },
      });
    }
  }
  console.log(`  ✓ ${fixtureTeams.length} fixture teams upserted`);

  // -------------------------------------------------------------------------
  // 7d. Team Members (球员↔球队 绑定关系)
  // -------------------------------------------------------------------------
  const upsertTeamMember = async (params: {
    teamId: number;
    playerId: number;
    role?: string;
    status?: string;
    invitedBy?: number | null;
  }) => {
    const { teamId, playerId, role = 'member', status = 'active', invitedBy = null } = params;
    const now = new Date();
    await prisma.teamMember.upsert({
      where: { teamId_playerId: { teamId, playerId } },
      update: { role, status, invitedBy, joinedAt: status === 'active' ? now : null },
      create: {
        teamId,
        playerId,
        role,
        status,
        invitedBy,
        invitedAt: now,
        joinedAt: status === 'active' ? now : null,
      },
    });
  };

  // 测试球员 13800000001 加入测试球队 13800000002（active member）
  await upsertTeamMember({
    teamId: testTeamProfile.id,
    playerId: testPlayerProfile.id,
    role: 'member',
    status: 'active',
    invitedBy: testTeamUser.id,
  });

  // mock 球员按 career 字段绑定到同名 mock 球队
  for (const mp of mockPlayers) {
    const teamName = mockTeams.find((t) => t.shortName && mp.career.includes(t.shortName))?.teamName;
    if (!teamName) continue;
    const teamUser = await prisma.user.findUnique({ where: { openid: mockTeams.find((t) => t.teamName === teamName)!.openid } });
    if (!teamUser) continue;
    const teamProfile = await prisma.teamProfile.findUnique({ where: { userId: teamUser.id } });
    const playerUser = await prisma.user.findUnique({ where: { openid: mp.openid } });
    if (!teamProfile || !playerUser) continue;
    const playerProfile = await prisma.playerProfile.findUnique({ where: { userId: playerUser.id } });
    if (!playerProfile) continue;
    await upsertTeamMember({
      teamId: teamProfile.id,
      playerId: playerProfile.id,
      role: 'member',
      status: 'active',
      invitedBy: teamUser.id,
    });
  }

  // 额外造一条 pending 邀请：mock_player_010 被测试球队邀请，便于测试"待接受邀请"流程
  const pendingPlayerUser = await prisma.user.findUnique({ where: { openid: 'mock_player_010' } });
  if (pendingPlayerUser) {
    const pendingPlayerProfile = await prisma.playerProfile.findUnique({ where: { userId: pendingPlayerUser.id } });
    if (pendingPlayerProfile) {
      await upsertTeamMember({
        teamId: testTeamProfile.id,
        playerId: pendingPlayerProfile.id,
        role: 'member',
        status: 'pending',
        invitedBy: testTeamUser.id,
      });
    }
  }
  console.log('  ✓ Team members upserted (test player → test team, mock players → mock teams, 1 pending invite)');

  // -------------------------------------------------------------------------
  // 8. Matches (赛事数据 — 虚构 + 真实，从 fixtures 加载)
  // -------------------------------------------------------------------------
  const fixtureMatches: Array<{
    competition: string; competitionType: string;
    homeTeam: string; homeTeamShort: string; homeTeamLogo: string | null;
    awayTeam: string; awayTeamShort: string; awayTeamLogo: string | null;
    homeScore: number | null; awayScore: number | null;
    matchDate: string; matchTime: string;
    venue: string; city: string;
    status: string; round: string | null; highlight: string | null;
  }> = JSON.parse(fs.readFileSync(path.join(seedAssetsDir, 'fixtures', 'matches.json'), 'utf-8'));

  // Only seed if table is empty
  const matchCount = await prisma.match.count();
  if (matchCount === 0) {
    for (const m of fixtureMatches) {
      const homeLogo = m.homeTeamLogo
        ? ensureSeedAvatar(uploadsDir, m.homeTeamLogo.replace('seed-avatar-', '').replace('.png', ''))
        : null;
      const awayLogo = m.awayTeamLogo
        ? ensureSeedAvatar(uploadsDir, m.awayTeamLogo.replace('seed-avatar-', '').replace('.png', ''))
        : null;

      await prisma.match.create({
        data: {
          competition: m.competition,
          competitionType: m.competitionType,
          homeTeam: m.homeTeam,
          homeTeamShort: m.homeTeamShort,
          homeTeamLogo: homeLogo,
          awayTeam: m.awayTeam,
          awayTeamShort: m.awayTeamShort,
          awayTeamLogo: awayLogo,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          matchDate: m.matchDate,
          matchTime: m.matchTime,
          venue: m.venue,
          city: m.city,
          status: m.status,
          round: m.round,
          highlight: m.highlight,
        },
      });
    }
    console.log(`  ✓ ${fixtureMatches.length} matches seeded`);
  } else {
    console.log(`  - matches already seeded (${matchCount} records), skipping`);
  }

  // --- Backfill multi-role rows (idempotent) ---
  // Derive role membership from existing profiles + admin userType so a fresh
  // `migrate deploy + seed` run ends up with a populated user_role_v2 table.
  const playerUsers = await prisma.playerProfile.findMany({ select: { userId: true } });
  const teamUsers = await prisma.teamProfile.findMany({ select: { userId: true } });
  const adminUsers = await prisma.user.findMany({ where: { userType: 9 }, select: { id: true } });
  const roleRows = [
    ...playerUsers.map((p) => ({ userId: p.userId, role: 'player' })),
    ...teamUsers.map((t) => ({ userId: t.userId, role: 'team' })),
    ...adminUsers.map((a) => ({ userId: a.id, role: 'admin' })),
  ];
  for (const r of roleRows) {
    await prisma.userRole.upsert({
      where: { userId_role: { userId: r.userId, role: r.role } },
      update: {},
      create: r,
    });
  }
  console.log(`  ✓ ${roleRows.length} user role rows backfilled`);

  console.log('Seed complete.');
}

main().then(() => import('../src/scripts/backfill-profile-scores').then(({ backfillProfileScores }) => backfillProfileScores(prisma)))
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
