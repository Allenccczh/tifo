import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service';
import { ReferralService } from '../src/modules/referral/referral.service';

describe('referral tasks', () => {
  const db = new PrismaService();
  const service = new ReferralService(db);

  afterAll(() => db.$disconnect());

  it('counts either profile score and an approved job published by a direct invitee', async () => {
    const rollback = new Error('Discard referral test data');
    try {
      await db.$transaction(async (tx) => {
        const createUser = (referrerId?: number) => tx.user.create({
          data: {
            openid: randomUUID(),
            referralReceived: referrerId ? { create: { referrerId } } : undefined,
          },
        });
        const createTeam = (userId: number, profileScore = 0) => tx.teamProfile.create({
          data: { userId, teamName: '拉新测试球队', locationProvince: '北京', registrationTypes: [], competitions: [], profileScore },
        });
        const publishJob = async (userId: number, auditStatus: number) => {
          const team = await createTeam(userId);
          return tx.job.create({
            data: { teamId: team.id, publishedById: userId, title: '拉新测试职位', positions: [], headcount: 1, status: 'published', auditStatus },
          });
        };
        const inviter = await createUser();
        const direct = await createUser(inviter.id);
        const second = await createUser(direct.id);
        const tasks = async () => (await service.getTasks(inviter.id, tx)).tasks;

        const team = await createTeam(inviter.id, 69);
        expect((await tasks()).playerScore).toBe(false);
        await tx.teamProfile.update({ where: { id: team.id }, data: { profileScore: 70 } });
        expect((await tasks()).playerScore).toBe(true);
        await tx.teamProfile.update({ where: { id: team.id }, data: { profileScore: 69 } });
        await tx.playerProfile.create({ data: {
          userId: inviter.id, realName: '拉新测试球员', gender: 1, nationality: '中国', idNumber: '',
          birthDate: new Date('1995-01-01'), height: 175, weight: 70, preferredFoot: '右脚',
          hukouProvince: '北京', matchTypes: [], profileScore: 70,
        } });
        expect((await tasks()).playerScore).toBe(true);

        await publishJob(second.id, 1);
        expect((await tasks()).invitedUser).toBe(false);

        const directJob = await publishJob(direct.id, 0);
        expect((await tasks()).invitedUser).toBe(false);
        await tx.job.update({ where: { id: directJob.id }, data: { auditStatus: 1 } });
        expect((await tasks()).invitedUser).toBe(true);
        await tx.job.update({ where: { id: directJob.id }, data: { status: 'closed' } });
        expect((await tasks()).invitedUser).toBe(false);

        throw rollback;
      });
    } catch (error) {
      if (error !== rollback) throw error;
    }
  });
});
