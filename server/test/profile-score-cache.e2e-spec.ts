import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PlayerService } from '../src/modules/player/player.service';
import { TeamService } from '../src/modules/team/team.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { PlayerIdentityVerificationService } from '../src/modules/player/player-identity-verification.service';
import { calcPlayerProfileScore, calcTeamProfileScore } from '../src/common/utils/profile-score';
import { refreshProfileScore } from '../src/common/utils/profile-score';
import { Prisma } from '@prisma/client';

describe('stored profile scores follow editable data', () => {
  const db = new PrismaClient();
  const config = { getOrThrow: () => '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' };
  const safe = { assertTextSafe: async () => {} };
  const player = new PlayerService(db as never, config as never, safe as never);
  const team = new TeamService(db as never, safe as never);
  const admin = new AdminService(db as never, {} as never, config as never);
  let ownerId: number;
  let adminId: number;
  beforeAll(async () => {
    ownerId = (await db.user.create({ data: { openid: `score_owner_${Date.now()}` } })).id;
    adminId = (await db.user.create({ data: { openid: `score_admin_${Date.now()}`, userType: 9 } })).id;
  });
  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { operatorId: adminId } });
    await db.user.deleteMany({ where: { id: { in: [ownerId, adminId] } } });
    await db.$disconnect();
  });

  it('updates player scoring after scalar and relation writes and admin edits', async () => {
    const position = await db.position.findFirstOrThrow();
    await player.patchMyProfile(ownerId, { realName: '评分测试', matchTypes: ['11人制'], hukouProvince: '上海市', positionIds: [position.id], latestTeam: '测试球队', careers: [{ category: 'amateur', teamName: '测试球队' }] });
    let profile = await db.playerProfile.findUniqueOrThrow({ where: { userId: ownerId }, include: { positions: true, careers: true } });
    expect(profile.profileScore).toBe(calcPlayerProfileScore(profile));
    const previous = profile.profileScore;
    await admin.editPlayer(adminId, profile.id, { latestTeam: '' });
    profile = await db.playerProfile.findUniqueOrThrow({ where: { userId: ownerId }, include: { positions: true, careers: true } });
    expect(profile.profileScore).toBe(previous - 5);
  });

  it('updates team scoring in owner, admin and legacy competition writes', async () => {
    const created = await team.create(ownerId, { teamName: '评分测试', logoUrl: '/logo.png' });
    expect(created.profileScore).toBe(20);
    await team.saveMyProfile(ownerId, {
      teamName: '评分测试', foundedYear: 2000, wechatId: 'tifo_team', locationProvince: '上海市',
      hasBusinessEntity: true, description: '介绍', competitionName: '赛事', socialQrUrl: '/qr.png',
      galleryUrls: ['/photo.png'], businessLicenseUrl: '/proof.png', teamShortName: '测试',
      homeStadium: '主场', trophyWallUrls: ['/trophy.png'], competitionLocationCity: '上海市',
    });
    let profile = await db.teamProfile.findUniqueOrThrow({ where: { userId: ownerId } });
    expect(profile.profileScore).toBe(100);
    expect((await team.findMyProfile(ownerId)).wechatId).toBe('tifo_team');
    expect(await team.findOne(profile.id)).not.toHaveProperty('wechatId');
    expect((await team.findAll({ keyword: '评分测试' })).items.find(item => item.id === profile.id)).not.toHaveProperty('wechatId');
    await admin.editTeam(adminId, profile.id, { description: '' });
    profile = await db.teamProfile.findUniqueOrThrow({ where: { userId: ownerId } });
    expect(profile.profileScore).toBe(90);
    expect(profile.profileScore).toBe(calcTeamProfileScore(profile));
    const source = `score_custom_${Date.now()}`;
    await team.saveMyProfile(ownerId, { teamName: '评分测试', competitionName: null, competitions: [], customCompetition: source });
    await admin.editCustomCompetition(adminId, { source, value: '' });
    expect(await team.findMyProfile(ownerId)).toMatchObject({ wechatId: 'tifo_team', profileScore: 85 });
    expect(await team.saveMyProfile(ownerId, { teamName: '评分测试', wechatId: null })).toMatchObject({ wechatId: null, profileScore: 75 });
    await expect(admin.editTeam(adminId, profile.id, { profileScore: 100 })).rejects.toThrow('由系统计算');
  });

  it('recomputes player score after identity fields are verified without a real provider call', async () => {
    const before = await db.playerProfile.findUniqueOrThrow({ where: { userId: ownerId } });
    const identity = new PlayerIdentityVerificationService(db as never, config as never, { isConfigured: () => true, verify: async () => ({ result: '0', requestId: 'score-test', description: '一致' }) } as never);
    await identity.verify(ownerId, { realName: '评分测试', idNumber: '11010519491231002X', consent: true });
    const after = await db.playerProfile.findUniqueOrThrow({ where: { userId: ownerId } });
    expect(after.isVerified).toBe(true);
    expect(after.profileScore).toBe(before.profileScore + 5);
  });

  it('serializes independent positions-only and careers-only saves before calculating scores', async () => {
    const position = await db.position.findFirstOrThrow();
    for (let index = 0; index < 5; index++) {
      await player.patchMyProfile(ownerId, { positionIds: [], careers: [] });
      await Promise.all([
        player.patchMyProfile(ownerId, { positionIds: [position.id] }),
        player.patchMyProfile(ownerId, { careers: [{ category: 'amateur', teamName: `并发履历${index}` }] }),
      ]);
      const profile = await db.playerProfile.findUniqueOrThrow({ where: { userId: ownerId }, include: { positions: true, careers: true } });
      expect(profile.positions).toHaveLength(1);
      expect(profile.careers).toHaveLength(1);
      expect(profile.profileScore).toBe(calcPlayerProfileScore(profile));
    }
  }, 30000);

  it('serializes backfill calculations with relationship-only saves', async () => {
    for (let index = 0; index < 5; index++) {
      const before = await db.playerProfile.findUniqueOrThrow({ where: { userId: ownerId } });
      await Promise.all([
        db.$transaction(tx => refreshProfileScore(tx, 'player', before.id), { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }),
        player.patchMyProfile(ownerId, { careers: index % 2 ? [] : [{ category: 'amateur', teamName: '回填并发履历' }] }),
      ]);
      const after = await db.playerProfile.findUniqueOrThrow({ where: { userId: ownerId }, include: { positions: true, careers: true } });
      expect(after.profileScore).toBe(calcPlayerProfileScore(after));
    }
  }, 30000);
});
