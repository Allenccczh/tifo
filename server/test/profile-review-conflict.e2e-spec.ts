import 'dotenv/config';
import { ConflictException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { AdminService } from '../src/modules/admin/admin.service';
import { TeamService } from '../src/modules/team/team.service';

describe('profile moderation conditional writes (MySQL)', () => {
  const db = new PrismaClient();
  let ownerId: number;
  let operatorId: number;

  beforeAll(async () => {
    const operator = await db.user.create({ data: { openid: `review_conflict_admin_${Date.now()}` } });
    operatorId = operator.id;
  });
  beforeEach(async () => {
    ownerId = (await db.user.create({ data: { openid: `review_conflict_owner_${Date.now()}` } })).id;
  });
  afterEach(async () => {
    await db.auditLog.deleteMany({ where: { operatorId } });
    await db.user.delete({ where: { id: ownerId } });
  });
  afterAll(async () => {
    if (operatorId) await db.user.delete({ where: { id: operatorId } });
    await db.$disconnect();
  });

  function staleReadPrisma(entity: 'playerProfile' | 'teamProfile') {
    let changed = false;
    const wrap = (delegate: any) => ({
      findUnique: async (args: any) => {
        const row = await delegate.findUnique(args);
        if (!changed && row && !args.select) {
          changed = true;
          const model = db[entity] as any;
          await model.update({ where: { id: row.id }, data: { updatedAt: new Date(row.updatedAt.getTime() + 2000) } });
        }
        return row;
      },
      update: delegate.update.bind(delegate),
      updateMany: delegate.updateMany.bind(delegate),
    });
    return {
      [entity]: wrap(db[entity]),
      $transaction: (callback: any) => db.$transaction(tx => callback({ [entity]: wrap(tx[entity]), auditLog: tx.auditLog })),
    };
  }

  it.each(['player', 'team'] as const)('rejects stale %s moderation without a false success log', async (domain) => {
    const profile = domain === 'player'
      ? await db.playerProfile.create({ data: { userId: ownerId, realName: '条件写入测试', nationality: '中国', idNumber: '', gender: 1, birthDate: new Date('2000-01-01'), height: 180, weight: 75, preferredFoot: '右脚', hukouProvince: '', matchTypes: [], auditStatus: 1 } })
      : await db.teamProfile.create({ data: { userId: ownerId, teamName: '条件写入测试', locationProvince: '', registrationTypes: [], competitions: [], auditStatus: 1 } });
    const entity = domain === 'player' ? 'playerProfile' : 'teamProfile';
    const service = new AdminService(staleReadPrisma(entity) as never, {} as never, {} as never);
    const operation = domain === 'player'
      ? service.auditPlayer(operatorId, profile.id, { action: 'takedown', reason: '测试原因' })
      : service.auditTeam(operatorId, profile.id, { action: 'takedown', reason: '测试原因' });
    await expect(operation).rejects.toBeInstanceOf(ConflictException);
    expect(await db.auditLog.count({ where: { operatorId } })).toBe(0);
    const row = await (db[entity] as any).findUnique({ where: { id: profile.id } });
    expect(row.auditStatus).toBe(1);
  });

  it('rejects a stale team save instead of reporting unsaved fields as successful', async () => {
    const profile = await db.teamProfile.create({ data: { userId: ownerId, teamName: '原球队名称', locationProvince: '', registrationTypes: [], competitions: [], auditStatus: 1 } });
    const service = new TeamService(staleReadPrisma('teamProfile') as never, { assertTextSafe: async () => {} } as never);
    await expect(service.saveMyProfile(ownerId, { teamName: '未保存的名称' })).rejects.toBeInstanceOf(ConflictException);
    expect((await db.teamProfile.findUnique({ where: { id: profile.id } }))?.teamName).toBe('原球队名称');
  });
});
