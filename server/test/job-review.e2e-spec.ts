import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { FileService } from '../src/modules/file/file.service';
import { ProfileReviewService } from '../src/modules/profile-review/profile-review.service';

describe('job review permissions (MySQL)', () => {
  const db = new PrismaService();
  const run = randomUUID();
  const reviews = new ProfileReviewService(db);
  const admin = new AdminService(db, {} as FileService, {} as ConfigService);
  const users: number[] = [];
  const teams: number[] = [];
  const agents: number[] = [];

  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { operatorId: { in: users } } });
    await db.teamMember.deleteMany({ where: { teamId: { in: teams } } });
    await db.job.deleteMany({ where: { OR: [{ teamId: { in: teams } }, { agentId: { in: agents } }] } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  });

  it('keeps separate review records for the owner and authorized publisher', async () => {
    for (const name of ['owner', 'publisher', 'other']) {
      const user = await db.user.create({ data: { openid: name + run, roleEntries: { create: { role: 'player' } } } });
      users.push(user.id);
    }
    const [owner, publisher, other] = users;
    for (const userId of [owner, other]) {
      const team = await db.teamProfile.create({ data: {
        userId, teamName: '测试球队', locationProvince: '上海', competitions: [], registrationTypes: [],
      } });
      teams.push(team.id);
    }
    const delegate = await db.playerProfile.create({ data: {
      userId: publisher, realName: '测试发布人', nationality: '中国', idNumber: 'placeholder', gender: 1,
      birthDate: new Date('1998-01-01'), height: 178, weight: 70, preferredFoot: '右脚',
      hukouProvince: '上海', matchTypes: [],
    } });
    const membership = await db.teamMember.create({ data: {
      teamId: teams[0], playerId: delegate.id, role: 'admin', status: 'active',
    } });
    const createJob = (teamId: number, publishedById: number | null) => db.job.create({
      data: { teamId, publishedById, title: '守门员', positions: [], headcount: 1, status: 'published' },
    });
    const job = await createJob(teams[0], publisher);
    await expect(reviews.prepareJobReview(other, job.id)).rejects.toThrow('未找到该职位');
    const [ownerReview, duplicate, publisherReview] = await Promise.all([
      reviews.prepareJobReview(owner, job.id), reviews.prepareJobReview(owner, job.id),
      reviews.prepareJobReview(publisher, job.id),
    ]);
    expect(ownerReview.id).toBe(duplicate.id);
    expect(ownerReview.id).not.toBe(publisherReview.id);
    await admin.auditJob(other, job.id, { action: 'approve' });
    for (const [userId, record] of [[owner, ownerReview], [publisher, publisherReview]] as const) {
      await expect(reviews.detail(userId, record.id)).resolves.toEqual({
        id: record.id, jobTitle: job.title, kind: 'job', outcome: 'approve', reason: null, resolvedAt: expect.any(Date),
      });
      await expect(reviews.detail(other, record.id)).rejects.toThrow('未找到本次审核记录');
    }

    await db.teamMember.update({ where: { id: membership.id }, data: { role: 'member' } });
    await expect(reviews.prepareJobReview(publisher, job.id)).rejects.toThrow('未找到该职位');

    const legacy = await createJob(teams[1], null);
    await admin.auditJob(other, legacy.id, { action: 'approve' });
    await expect(reviews.prepareJobReview(other, legacy.id)).resolves.toMatchObject({ outcome: 'approve' });
  });

  it('restricts agent job reviews to the owner', async () => {
    const [owner, other] = await Promise.all(['agent-owner-', 'other-'].map(async (name) => {
      const user = await db.user.create({ data: { openid: name + run } });
      users.push(user.id);
      return user;
    }));
    const agent = await db.agentProfile.create({ data: {
      userId: owner.id, subjectType: 'personal', name: '测试经纪', locationProvince: '上海',
      locationCity: '上海', resources: [], galleryUrls: [], auditStatus: 1,
    } });
    agents.push(agent.id);
    const job = await db.job.create({ data: {
      agentId: agent.id, publishedById: owner.id, title: '测试职位', positions: [], headcount: 1, status: 'published',
    } });
    const review = await reviews.prepareJobReview(owner.id, job.id);
    await expect(reviews.prepareJobReview(other.id, job.id)).rejects.toThrow('未找到该职位');
    await admin.auditJob(other.id, job.id, { action: 'approve' });
    await expect(reviews.detail(owner.id, review.id)).resolves.toMatchObject({ outcome: 'approve', jobTitle: job.title });
  });
});
