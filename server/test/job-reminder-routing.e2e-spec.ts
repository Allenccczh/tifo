import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { FileService } from '../src/modules/file/file.service';
import { JobReminderService } from '../src/modules/job/job-reminder.service';
import { JobReminderWechatService } from '../src/modules/job/job-reminder-wechat.service';
import { ProfileReviewService } from '../src/modules/profile-review/profile-review.service';
import { ProfileReviewWechatService } from '../src/modules/profile-review/profile-review-wechat.service';

describe('job notification recipients (MySQL)', () => {
  const db = new PrismaService();
  const run = randomUUID();
  const jobsWechat = {
    mode: 'trial', templateId: 'jobs-' + run, usableOpenid: () => true,
    verifyIdentity: jest.fn(), send: jest.fn().mockResolvedValue('sent'),
  };
  const reviewWechat = {
    mode: 'trial', templateId: 'reviews-' + run, canSubscribe: () => true,
    verifyIdentity: jest.fn(), getAccessToken: jest.fn().mockResolvedValue('test'),
    send: jest.fn().mockResolvedValue('sent'),
  };
  const reminders = new JobReminderService(db, jobsWechat as unknown as JobReminderWechatService);
  const reviews = new ProfileReviewService(db, reviewWechat as unknown as ProfileReviewWechatService);
  const admin = new AdminService(db, {} as FileService, {} as ConfigService);
  const users: number[] = [];
  const teams: number[] = [];
  const agents: number[] = [];
  const decide = (userId: number, id: number) => reviews.recordDecision(userId, id, {
    attemptId: randomUUID(), templateId: reviewWechat.templateId, decision: 'accept',
  });

  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { operatorId: { in: users } } });
    await db.teamMember.deleteMany({ where: { teamId: { in: teams } } });
    await db.job.deleteMany({ where: { OR: [{ teamId: { in: teams } }, { agentId: { in: agents } }] } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  });

  it('routes a delegated publication to its reviewers and an unrelated subscriber exactly once', async () => {
    for (const name of ['owner', 'publisher', 'other']) {
      const user = await db.user.create({ data: { openid: name + run, roleEntries: { create: { role: 'player' } } } });
      users.push(user.id);
      await reminders.recordDecision(user.id, {
        attemptId: randomUUID(), decision: 'accept', templateId: jobsWechat.templateId, filters: {},
      });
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
    await decide(owner, ownerReview.id);
    await admin.auditJob(other, job.id, { action: 'approve' });
    await decide(publisher, publisherReview.id); // Authorization returned just after moderation.
    const notify = async (jobId: number) => {
      const publication = await db.jobPublication.findUniqueOrThrow({ where: { jobId } });
      for (const userId of users) await reminders['deliver'](publication, userId, 'test');
      await reviews['processQueue']();
    };
    await notify(job.id);
    await admin.auditJob(other, job.id, { action: 'approve' });
    await notify(job.id);
    expect(jobsWechat.send).toHaveBeenCalledTimes(1);
    expect(jobsWechat.send).toHaveBeenCalledWith('test', 'other' + run, expect.objectContaining({ jobId: job.id }));
    expect(reviewWechat.send).toHaveBeenCalledTimes(2);
    for (const [name, id] of [['owner', ownerReview.id], ['publisher', publisherReview.id]] as const) {
      expect(reviewWechat.send).toHaveBeenCalledWith('test', name + run, expect.objectContaining({ id, kind: 'job', outcome: 'approve' }));
    }
    for (const userId of [owner, publisher]) await expect(reminders.status(userId)).resolves.toMatchObject({ available: true });

    await db.teamMember.update({ where: { id: membership.id }, data: { role: 'member' } });
    await expect(reviews.prepareJobReview(publisher, job.id)).rejects.toThrow('未找到该职位');

    await reminders.recordDecision(other, {
      attemptId: randomUUID(), decision: 'accept', templateId: jobsWechat.templateId, filters: {},
    });
    const legacy = await createJob(teams[1], null);
    await admin.auditJob(other, legacy.id, { action: 'approve' });
    await notify(legacy.id);
    expect(jobsWechat.send).toHaveBeenCalledWith('test', 'owner' + run, expect.objectContaining({ jobId: legacy.id }));
    expect(reviewWechat.send).toHaveBeenCalledTimes(2);
    await expect(reminders.status(other)).resolves.toMatchObject({ available: true });
    await expect(reviews.prepareJobReview(other, legacy.id)).resolves.toMatchObject({ outcome: 'approve', templateId: null });
  });

  it('preserves the agent publisher grant and only sends new agent jobs to compatible clients', async () => {
    jobsWechat.send.mockClear();
    reviewWechat.send.mockClear();
    const [owner, supported, legacy] = await Promise.all(['agent-owner-', 'agent-supported-', 'agent-legacy-'].map(async (name) => {
      const user = await db.user.create({ data: { openid: name + run, roleEntries: { create: { role: 'player' } } } });
      users.push(user.id);
      await reminders.recordDecision(user.id, {
        attemptId: randomUUID(), decision: 'accept', templateId: jobsWechat.templateId, filters: {},
      }, name !== 'agent-legacy-');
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
    await expect(reviews.prepareJobReview(supported.id, job.id)).rejects.toThrow('未找到该职位');
    await decide(owner.id, review.id);
    await admin.auditJob(supported.id, job.id, { action: 'approve' });

    const publication = await db.jobPublication.findUniqueOrThrow({ where: { jobId: job.id } });
    for (const { id } of [owner, supported, legacy]) await reminders['deliver'](publication, id, 'test');
    await reviews['processQueue']();

    expect(jobsWechat.send).toHaveBeenCalledTimes(1);
    expect(jobsWechat.send).toHaveBeenCalledWith('test', supported.openid, expect.objectContaining({ jobId: job.id }));
    expect(reviewWechat.send).toHaveBeenCalledTimes(1);
    expect(reviewWechat.send).toHaveBeenCalledWith('test', owner.openid, expect.objectContaining({ id: review.id, kind: 'job', outcome: 'approve' }));
    for (const { id } of [owner, legacy]) await expect(reminders.status(id)).resolves.toMatchObject({ available: true });
  });
});
