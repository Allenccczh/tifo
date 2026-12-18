import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { refreshProfileScore } from '../src/common/utils/profile-score';
import { createTestApp } from './test-utils';

describe('Agent recruitment (MySQL)', () => {
  let app: INestApplication;
  let db: PrismaService;
  const createdUsers: number[] = [];

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
  });

  afterAll(async () => {
    if (!app) return;
    const auth = app.get(AuthService);
    for (const id of createdUsers) await auth.deleteAccount(id);
    await db.message.deleteMany({ where: { senderId: { in: createdUsers } } });
    await app.close();
  });

  async function identity(role: 'team' | 'player' | null) {
    const user = await db.user.create({ data: { openid: `phone_${randomUUID()}`, userType: role === 'team' ? 2 : role === 'player' ? 1 : 0 } });
    createdUsers.push(user.id);
    return { user, token: app.get(JwtService).sign({ sub: user.id, roles: role ? [role] : [], activeRole: role }) };
  }

  it('protects proofs, isolates publishers and atomically records applications across review cycles', async () => {
    const api = request(app.getHttpServer());
    const owner = await identity('team');
    const player = await identity('player');
    const admin = await db.userRole.findFirstOrThrow({ where: { role: 'admin', user: { isActive: true } } });
    const adminToken = app.get(JwtService).sign({ sub: admin.userId, roles: ['admin'], activeRole: 'admin' });
    const team = await db.teamProfile.create({ data: { userId: owner.user.id, teamName: '经纪流程测试球队', locationProvince: '北京市', registrationTypes: [], competitions: [] } });
    const teamJob = await db.job.create({ data: { teamId: team.id, title: '球队专属职位', positions: [], headcount: 1 } });
    const applicant = await db.playerProfile.create({ data: { userId: player.user.id, realName: '经纪流程测试球员', gender: 1, nationality: '中国', idNumber: '', birthDate: new Date('1995-01-01'), height: 175, weight: 70, preferredFoot: '右脚', hukouProvince: '北京市', matchTypes: [] } });
    const title = `经纪流程测试 ${randomUUID().slice(0, 8)}`;
    const input = {
      subjectType: 'company', name: title, locationProvince: '北京市', locationCity: '朝阳区',
      resources: ['熟悉的赛事', '熟悉的球队'], galleryUrls: [],
    };
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jU1sAAAAASUVORK5CYII=', 'base64');

    await api.post('/api/v1/agents/me/submit').auth(owner.token, { type: 'bearer' }).send(input).expect(400);
    const proof = await api.post('/api/v1/files/upload').auth(owner.token, { type: 'bearer' })
      .field('purpose', 'agent_company_proof').attach('file', png, { filename: 'proof.png', contentType: 'image/png' }).expect(201);
    const proofRoute = '/api/v1' + proof.body.data.url;
    expect(await db.agentProof.count({ where: { userId: owner.user.id } })).toBe(1);
    expect(await db.fileRecord.count({ where: { userId: owner.user.id } })).toBe(0);
    await api.get(proofRoute).auth(owner.token, { type: 'bearer' }).expect('Content-Type', /image\/png/).expect(200);
    await api.get(proofRoute).auth(adminToken, { type: 'bearer' }).expect(200);
    await api.get(proofRoute).auth(player.token, { type: 'bearer' }).expect(404);
    await api.get(proofRoute).expect(401);

    const subject = { ...input, proofFileId: proof.body.data.id };
    await api.post('/api/v1/agents/me/submit').auth(owner.token, { type: 'bearer' })
      .send({ ...subject, isVerified: true, profileScore: 100 }).expect(400);
    const { body: { data: agent } } = await api.post('/api/v1/agents/me/submit').auth(owner.token, { type: 'bearer' }).send(subject).expect(201);
    expect(agent).toMatchObject({ isVerified: false, profileScore: 40 });
    const agentToken = (await api.put('/api/v1/auth/active-role').auth(owner.token, { type: 'bearer' })
      .set('x-tifo-agent', '1').send({ role: 'agent' }).expect(200)).body.data.token;
    const legacyProfile = (await api.get('/api/v1/auth/profile').auth(agentToken, { type: 'bearer' }).expect(200)).body.data;
    expect(legacyProfile).toMatchObject({ roles: ['team'], userType: 2, activeRole: 'team' });
    const publicProfile = `/api/v1/agents/${agent.id}`;
    const jobInput = { title, positions: [1], headcount: 1, status: 'published' };
    await api.get(publicProfile).expect(404);
    await api.post('/api/v1/jobs').auth(agentToken, { type: 'bearer' }).send(jobInput).expect(403);
    const auditUrl = `/api/v1/admin/agents/${agent.id}/audit`;
    const verification = `/api/v1/admin/users/${owner.user.id}/verifications/agent`;
    await api.put(verification).auth(agentToken, { type: 'bearer' }).send({ isVerified: true }).expect(403);
    await api.put(verification).auth(adminToken, { type: 'bearer' }).send({ isVerified: true }).expect(200);
    await api.get(publicProfile).expect(404);
    const [first, second] = await Promise.all([
      api.post(auditUrl).auth(adminToken, { type: 'bearer' }).send({ action: 'approve', updatedAt: agent.updatedAt }),
      api.post(auditUrl).auth(adminToken, { type: 'bearer' }).send({ action: 'approve', updatedAt: agent.updatedAt }),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    const approved = (await api.get(publicProfile).expect(200)).body.data;
    expect(approved.resources).toEqual(input.resources);
    expect(approved.proofFileId).toBeUndefined();
    expect(approved.isVerified).toBe(true);
    const discovery = await api.get('/api/v1/discovery/teams-agents').query({ keyword: title }).expect(200);
    expect(discovery.body.data.items).toEqual([expect.objectContaining({ type: 'agent', profile: expect.objectContaining({ id: agent.id, isVerified: true }) })]);
    expect(discovery.body.data.items[0].profile.profileScore).toBeUndefined();
    await api.put(verification).auth(adminToken, { type: 'bearer' }).send({ isVerified: false }).expect(200);
    expect((await api.get(publicProfile).expect(200)).body.data.isVerified).toBe(false);

    const job = (await api.post('/api/v1/jobs').auth(agentToken, { type: 'bearer' }).send(jobInput).expect(201)).body.data;
    expect(job).toMatchObject({ agentId: agent.id, teamId: null });
    const publicJob = `/api/v1/jobs/${job.id}`;
    const getJob = () => api.get(publicJob).set('x-tifo-agent', '1');
    await getJob().expect(404);
    await api.get(`/api/v1/jobs/mine/${job.id}`).auth(owner.token, { type: 'bearer' }).expect(403);
    const teamJobs = await api.get('/api/v1/jobs/mine/list').auth(owner.token, { type: 'bearer' }).expect(200);
    expect(teamJobs.body.data.items.map((item: { id: number }) => item.id)).toEqual([teamJob.id]);
    await api.post(`/api/v1/admin/jobs/${job.id}/audit`).auth(adminToken, { type: 'bearer' }).send({ action: 'approve' }).expect(201);
    await api.get(publicJob).expect(404);
    await getJob().expect(200);
    const feed = () => api.get('/api/v1/jobs').query({ keyword: title });
    expect((await feed().expect(200)).body.data.items).toEqual([]);
    expect((await feed().set('x-tifo-agent', '1').expect(200)).body.data.items).toHaveLength(1);
    const message = {
      targetId: owner.user.id, targetRole: 'agent', type: 'resume_link',
      content: JSON.stringify({ jobId: job.id }), submissionId: randomUUID(),
    };
    const send = (submission = message) => api.post('/api/v1/chat/v2/messages').auth(player.token, { type: 'bearer' }).send(submission);
    const [firstSend, retry] = await Promise.all([send().expect(201), send().expect(201)]);
    expect(firstSend.body.data.id).toBe(retry.body.data.id);
    const conversations = () => api.get('/api/v1/chat/v2/conversations').auth(player.token, { type: 'bearer' });
    expect((await conversations().expect(200)).body.data).toEqual([]);
    expect((await conversations().set('x-tifo-agent', '1').expect(200)).body.data).toHaveLength(1);
    const incoming = `/api/v1/applications/by-job/${job.id}`;
    const { body: { data: received } } = await api.get(incoming).auth(agentToken, { type: 'bearer' }).expect(200);
    expect(received.items).toHaveLength(1);
    expect(received.items[0]).toMatchObject({ playerId: applicant.id, agentId: agent.id });
    await api.get(incoming).auth(owner.token, { type: 'bearer' }).expect(403);

    const updated = (await api.post('/api/v1/agents/me/submit').auth(agentToken, { type: 'bearer' })
      .send({ ...subject, locationProvince: '全国', locationCity: '', description: '更新后重新审核' }).expect(201)).body.data;
    expect(updated).toMatchObject({ locationProvince: '全国', locationCity: '' });
    expect(updated.profileScore).toBe(60);
    await api.get(publicProfile).expect(404);
    await getJob().expect(404);
    await send({ ...message, submissionId: randomUUID() }).expect(404);
    await api.put(`/api/v1/applications/${received.items[0].id}/decide`).auth(agentToken, { type: 'bearer' })
      .send({ action: 'accept' }).expect(200);
    await api.post(auditUrl).auth(adminToken, { type: 'bearer' }).send({ action: 'approve', updatedAt: updated.updatedAt }).expect(201);
    await getJob().expect(200);
  }, 30000);

  it('backfills old agent scores idempotently, preserving stored dates and review status', async () => {
    const { user } = await identity(null);
    const updatedAt = new Date('2026-12-01T12:00:00Z');
    const agent = await db.agentProfile.create({ data: {
      userId: user.id, subjectType: 'individual', name: '历史经纪资料', nationality: '中国', gender: 2,
      locationProvince: '浙江省', locationCity: '杭州市', resources: ['赛事'], galleryUrls: [],
      auditStatus: 2, rejectReason: '需补充资料', updatedAt,
    } });
    expect(agent.profileScore).toBe(0);
    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(db.$transaction(tx => refreshProfileScore(tx, 'agent', agent.id))).resolves.toBe(50);
    }
    await expect(db.agentProfile.findUniqueOrThrow({ where: { id: agent.id } })).resolves.toMatchObject({
      createdAt: agent.createdAt, updatedAt, profileScore: 50, auditStatus: 2, rejectReason: '需补充资料',
    });
    await expect(db.user.findUniqueOrThrow({ where: { id: user.id } })).resolves.toMatchObject({ lastActiveAt: null });
  });
});
