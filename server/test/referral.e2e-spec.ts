import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { AdminService } from '../src/modules/admin/admin.service';
import { FileService } from '../src/modules/file/file.service';
import { recordReferralCompletion } from '../src/modules/referral/referral-completion';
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
        expect(await service.getTasks(inviter.id, tx)).toMatchObject({ invitedCount: 0, qualifiedCount: 0, claimableCount: 0 });
        const direct = await createUser(inviter.id);
        const second = await createUser(direct.id);
        const tasks = async () => (await service.getTasks(inviter.id, tx)).tasks;
        const invitees = async () => (await service.getProgress(inviter.id, 1, tx)).invitees;
        await tx.user.update({ where: { id: direct.id }, data: { nickname: '小林', avatarUrl: '/uploads/lin.png' } });
        expect(await invitees()).toEqual([{
          number: 1, nickname: '小林', avatarUrl: '/uploads/lin.png', unavailable: false, qualified: false,
          teamCreated: false, jobPublished: false, review: 'none',
        }]);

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
        await recordReferralCompletion(tx, second.id);
        expect((await tasks()).invitedUser).toBe(false);

        const directJob = await publishJob(direct.id, 0);
        await tx.teamProfile.update({ where: { userId: direct.id }, data: { logoUrl: '/uploads/team.png' } });
        expect(await invitees()).toMatchObject([{ nickname: '小林', avatarUrl: '/uploads/lin.png' }]);
        await tx.user.update({ where: { id: direct.id }, data: { nickname: '  ', avatarUrl: null } });
        expect(await invitees()).toMatchObject([{ nickname: '拉新测试球队', avatarUrl: '/uploads/team.png' }]);
        await tx.teamProfile.update({ where: { userId: direct.id }, data: { auditStatus: 3 } });
        expect(await invitees()).toMatchObject([{ nickname: null, avatarUrl: null }]);
        await tx.teamProfile.update({ where: { userId: direct.id }, data: { auditStatus: 1 } });
        await recordReferralCompletion(tx, direct.id);
        expect((await tasks()).invitedUser).toBe(false);
        expect(await invitees()).toMatchObject([{ teamCreated: true, jobPublished: true, review: 'pending' }]);
        await tx.job.update({ where: { id: directJob.id }, data: { auditStatus: 2 } });
        expect((await invitees())[0].review).toBe('rejected');
        await tx.user.update({ where: { id: direct.id }, data: { isActive: false } });
        expect(await invitees()).toMatchObject([{
          unavailable: true, nickname: null, avatarUrl: null, teamCreated: false, jobPublished: false, review: 'none',
        }]);
        await tx.user.update({ where: { id: direct.id }, data: { isActive: true } });
        await tx.job.update({ where: { id: directJob.id }, data: { auditStatus: 1 } });
        await recordReferralCompletion(tx, direct.id);
        expect((await tasks()).invitedUser).toBe(true);
        await tx.job.update({ where: { id: directJob.id }, data: { status: 'closed' } });
        await tx.job.delete({ where: { id: directJob.id } });
        expect(await invitees()).toMatchObject([{ qualified: true, teamCreated: true, jobPublished: true, review: 'approved' }]);
        expect(await service.getTasks(inviter.id, tx)).toMatchObject({ invitedCount: 1, qualifiedCount: 1, claimableCount: 1 });
        await tx.user.delete({ where: { id: direct.id } });
        expect(await invitees()).toMatchObject([{ nickname: null, avatarUrl: null, unavailable: true, qualified: true }]);
        expect(await service.getTasks(inviter.id, tx)).toMatchObject({ invitedCount: 1, qualifiedCount: 1, claimableCount: 1 });
        expect(await tx.referral.findFirst({ where: { referrerId: inviter.id } })).toMatchObject({ referredUserId: null });

        throw rollback;
      });
    } catch (error) {
      if (error !== rollback) throw error;
    }
  });

  it('preserves single claims and grants multiple links up to the limit across restocks and concurrent requests', async () => {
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
      const job = await db.job.create({
        data: {
          teamId: inviteeTeam.id,
          publishedById: invitee.id,
          title: `测试职位-${label}`,
          positions: [],
          headcount: 1,
          status: 'published',
          auditStatus: 0,
        },
      });
      const reviewer = new AdminService(db, {} as FileService, {} as ConfigService);
      await reviewer.auditJob(inviter.id, job.id, { action: 'approve' });
      await reviewer.editJob(inviter.id, job.id, { title: '编辑后再次达标' });
      expect((await service.getTasks(inviter.id)).qualifiedCount).toBe(1);
      return inviter;
    };

    const verifyClaims = async (tx: Prisma.TransactionClient) => {
      // Reserve existing stock only during claims. Cleanup must run after these locks are released.
      await tx.$queryRaw`
        SELECT id FROM referral_reward_link FORCE INDEX (idx_referral_reward_link_status_id)
        WHERE status = 'available' AND assigned_user_id IS NULL ORDER BY id FOR UPDATE
      `;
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

      await expect(service.claimReward(inviter2.id)).rejects.toThrow('奖励暂已领完');
      expect(await service.getTasks(inviter2.id)).toMatchObject({ claimed: false, canClaim: true });
      // Give the first user more eligible friends than the cap and one still in progress.
      const invite = (completedAt: Date | null) => db.user.create({ data: {
        openid: randomUUID(), referralReceived: { create: { referrerId: inviter1.id, completedAt } },
      } }).then(user => createdUserIds.push(user.id));
      await invite(null);
      for (let i = 0; i < 11; i++) await invite(new Date());
      const first = await service.getProgress(inviter1.id);
      const next = await service.getProgress(inviter1.id, 2);
      expect(first.pages).toBe(2);
      expect(first.invitees).toHaveLength(10);
      expect(next.invitees.map(item => item.number)).toEqual([11, 12, 13]);
      expect(first.invitees[1].qualified).toBe(false);
      expect(await service.getTasks(inviter1.id)).toMatchObject({
        invitedCount: 13, qualifiedCount: 12, claimedCount: 1, claimableCount: 9, rewardLimit: 10,
      });
      const restock = async (count: number) => {
        const urls = Array.from({ length: count }, () => `https://example.com/${tag}/${randomUUID()}`);
        createdLinkUrls.push(...urls);
        await service.batchCreateLinks(admin.id, { urls });
      };
      await restock(2);
      expect(await service.claimReward(inviter1.id)).toEqual(firstClaim);
      const partial = await service.claimRewards(inviter1.id);
      expect(partial).toMatchObject({ grantedCount: 2, claimedCount: 3, claimableCount: 7 });
      await expect(service.claimRewards(inviter1.id)).rejects.toThrow('奖励暂已领完');
      await restock(8);
      const concurrent = await Promise.all([service.claimRewards(inviter1.id), service.claimRewards(inviter1.id)]);
      expect(concurrent.map(result => result.grantedCount).sort()).toEqual([0, 7]);
      const full = await service.getTasks(inviter1.id);
      expect(full).toMatchObject({ claimedCount: 10, claimableCount: 0, rewardUrl: firstClaim.rewardUrl });
      expect(new Set(full.rewards.map(item => item.rewardUrl)).size).toBe(10);
      expect((await service.listLinksForAdmin({ keyword: tag, status: 'assigned' })).total).toBe(10);

      await db.referralReward.create({ data: { userId: admin.id } });
      const legacy = await service.claimRewards(admin.id);
      expect(legacy).toMatchObject({ grantedCount: 1, claimedCount: 1, claimableCount: 0 });
      expect(legacy.rewards[0].sequence).toBe(1);
    };
    try {
      await db.$transaction(verifyClaims, { isolationLevel: 'ReadCommitted', timeout: 30000 });
    } finally {
      await db.referralReward.deleteMany({ where: { userId: { in: createdUserIds } } });
      await db.referralRewardLink.deleteMany({ where: { url: { in: createdLinkUrls } } });
      await db.auditLog.deleteMany({ where: { operatorId: { in: createdUserIds } } });
      await db.job.deleteMany({ where: { publishedById: { in: createdUserIds } } });
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  }, 35000);
});
