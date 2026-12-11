import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service';
import { ReferralService } from '../src/modules/referral/referral.service';

describe('referral tasks & reward links', () => {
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

  it('batch imports links, atomically assigns once per user, handles out-of-stock, and blocks deleting assigned links', async () => {
    const tag = randomUUID().slice(0, 8);
    const createdUserIds: number[] = [];
    const createdLinkUrls = [
      `http://shop.example.com/#/goodsDetail/${tag}?goodId=1&goodsCode=CODE1`,
      `http://shop.example.com/#/goodsDetail/${tag}?goodId=1&goodsCode=CODE2`,
    ];

    const createQualifiedInviter = async (label: string) => {
      const inviter = await db.user.create({
        data: { openid: `ref-inviter-${label}-${tag}`, nickname: `邀请人-${label}-${tag}` },
      });
      createdUserIds.push(inviter.id);
      await db.teamProfile.create({
        data: {
          userId: inviter.id,
          teamName: `测试队-${label}`,
          locationProvince: '北京',
          registrationTypes: [],
          competitions: [],
          profileScore: 80,
        },
      });
      const invitee = await db.user.create({
        data: {
          openid: `ref-invitee-${label}-${tag}`,
          referralReceived: { create: { referrerId: inviter.id } },
        },
      });
      createdUserIds.push(invitee.id);
      const inviteeTeam = await db.teamProfile.create({
        data: {
          userId: invitee.id,
          teamName: `被邀队-${label}`,
          locationProvince: '北京',
          registrationTypes: [],
          competitions: [],
          profileScore: 50,
        },
      });
      await db.job.create({
        data: {
          teamId: inviteeTeam.id,
          publishedById: invitee.id,
          title: `测试职位-${label}`,
          positions: [],
          headcount: 1,
          status: 'published',
          auditStatus: 1,
        },
      });
      return inviter;
    };

    try {
      const admin = await db.user.create({
        data: { openid: `ref-admin-${tag}`, nickname: `管理员-${tag}` },
      });
      createdUserIds.push(admin.id);

      const inviter1 = await createQualifiedInviter('A');
      const inviter2 = await createQualifiedInviter('B');

      // 1. Batch create with quotes + duplicate inside batch
      const batchRes = await service.batchCreateLinks(admin.id, {
        urls: [`“${createdLinkUrls[0]}”`, createdLinkUrls[0], createdLinkUrls[1]],
        note: `批次-${tag}`,
      });
      expect(batchRes).toEqual({ totalSubmitted: 3, createdCount: 2, skippedDuplicateCount: 1 });

      // 2. Delete one available link so only 1 link remains in our test batch
      const listBefore = await service.listLinksForAdmin({ keyword: tag, page: 1, pageSize: 20 });
      expect(listBefore.total).toBe(2);
      const secondLink = listBefore.items.find((i) => i.url === createdLinkUrls[1])!;
      await service.deleteLink(admin.id, secondLink.id);

      // 3. First qualified user claims concurrently with stock = 1 -> both succeed idempotently with same link
      const [firstClaim, concurrentClaim] = await Promise.all([
        service.claimReward(inviter1.id),
        service.claimReward(inviter1.id),
      ]);
      expect(firstClaim.claimed).toBe(true);
      expect(firstClaim.rewardUrl).toBe(createdLinkUrls[0]);
      expect(firstClaim.rewardNote).toBe(`批次-${tag}`);
      expect(concurrentClaim.rewardUrl).toBe(firstClaim.rewardUrl);

      const tasksAfterClaim = await service.getTasks(inviter1.id);
      expect(tasksAfterClaim.claimed).toBe(true);
      expect(tasksAfterClaim.canClaim).toBe(false);
      expect(tasksAfterClaim.rewardUrl).toBe(createdLinkUrls[0]);

      // 4. Admin list shows assigned status and recipient details; deleting assigned link fails
      const listAssigned = await service.listLinksForAdmin({ keyword: tag, status: 'assigned', page: 1, pageSize: 20 });
      expect(listAssigned.total).toBe(1);
      expect(listAssigned.items[0].status).toBe('assigned');
      expect(listAssigned.items[0].assignedUser?.id).toBe(inviter1.id);
      expect(listAssigned.items[0].assignedUser?.nickname).toBe(`邀请人-A-${tag}`);
      await expect(service.deleteLink(admin.id, listAssigned.items[0].id)).rejects.toThrow('已发放的奖励链接不可删除');

      // 5. If no remaining available links globally, second inviter gets out-of-stock error
      const remainingAvailable = await db.referralRewardLink.count({ where: { status: 'available' } });
      if (remainingAvailable === 0) {
        await expect(service.claimReward(inviter2.id)).rejects.toThrow('奖励暂已领完');
        const inviter2Tasks = await service.getTasks(inviter2.id);
        expect(inviter2Tasks.claimed).toBe(false);
        expect(inviter2Tasks.canClaim).toBe(true);
      }
    } finally {
      await db.referralReward.deleteMany({ where: { userId: { in: createdUserIds } } });
      await db.referralRewardLink.deleteMany({ where: { url: { in: createdLinkUrls } } });
      await db.auditLog.deleteMany({ where: { operatorId: { in: createdUserIds } } });
      await db.job.deleteMany({ where: { publishedById: { in: createdUserIds } } });
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });
});
