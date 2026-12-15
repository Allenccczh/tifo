import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createCipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import * as request from 'supertest';
import { createTestApp } from './test-utils';
import { AdminService } from '../src/modules/admin/admin.service';
import { WechatService } from '../src/modules/auth/wechat.service';
import { openProfileReview } from '../src/modules/profile-review/profile-review-round';
import { DeliveryService } from '../src/modules/review-notification/delivery.service';
import { FollowersService } from '../src/modules/review-notification/followers.service';
import { OfficialAccount, WechatError } from '../src/modules/review-notification/official-account';
import { PrismaService } from '../src/prisma/prisma.service';

describe('服务号审核通知 (MySQL, simulated WeChat)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: AdminService;
  let queue: DeliveryService;
  let oa: OfficialAccount;
  let followers: FollowersService;
  let userId: number;
  let otherId: number;
  let teamId: number;
  const openid = randomUUID();
  const unionid = randomUUID();
  const official = randomUUID();
  const key = randomBytes(32);
  const config = '/api/v1/review-notifications';
  const callback = '/api/v1/wechat/official/callback';
  const subscriber = { openid: official, unionid, subscribe: 1, subscribe_time: Math.floor(Date.now() / 1000) - 3600 };
  const send = jest.fn();
  const http = () => request(app.getHttpServer());
  const auth = (sub = userId) => 'Bearer ' + app.get(JwtService).sign({ sub, roles: ['player'] });
  const toggle = (enabled: boolean) => http().put(config).set('Authorization', auth()).send({ enabled, code: 'wx' });
  const task = (reviewId: number) => db.reviewNotificationDelivery.findUnique({ where: { reviewId } });
  const templates = [
    { template_id: 'pass', title: '账号审核通过通知', content: '角色{{thing9.DATA}}审核时间{{time7.DATA}}' },
    { template_id: 'fail', title: '认证资料审核未通过通知', content: '审核时间{{time8.DATA}}审核项目{{thing10.DATA}}' },
  ];

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    admin = app.get(AdminService);
    queue = app.get(DeliveryService);
    followers = app.get(FollowersService);
    oa = app.get(OfficialAccount);
    expect(oa.enabled).toBe(false);
    otherId = (await db.user.create({ data: { openid: randomUUID() } })).id;
    jest.spyOn(app.get(WechatService), 'code2session').mockResolvedValue({ openid, unionid, session_key: '' });
    jest.spyOn(global, 'fetch').mockImplementation(async url => {
      if (String(url).endsWith('/stable_token')) return Response.json({ access_token: 'oa-only' });
      if (String(url).includes('get_all_private_template')) return Response.json({ template_list: templates });
      throw new Error('External requests blocked');
    });
  }, 30000);

  beforeEach(async () => {
    userId = (await db.user.create({ data: { openid } })).id;
    teamId = (await db.teamProfile.create({ data: {
      userId, teamName: '联调', locationProvince: '', registrationTypes: [], competitions: [],
    } })).id;
    Object.assign(oa, new OfficialAccount(new ConfigService({
      WECHAT_APPID: 'mini', WECHAT_SECRET: 'mini-secret', WECHAT_OA_ENABLED: 'true',
      WECHAT_OA_NAME: 'test', WECHAT_OA_APPID: 'oa-' + official, WECHAT_OA_SECRET: 'secret',
      WECHAT_OA_TOKEN: 'test-token', WECHAT_OA_ENCODING_AES_KEY: key.toString('base64').slice(0, 43),
      WECHAT_OA_REVIEW_APPROVED_TEMPLATE_ID: 'pass', WECHAT_OA_REVIEW_REJECTED_TEMPLATE_ID: 'fail',
      WECHAT_OA_ALLOW_ALL: 'false', WECHAT_OA_TEST_USER_IDS: String(userId),
    })));
    send.mockReset().mockImplementation(async () => String(send.mock.calls.length));
    oa.send = send;
    oa.follower = jest.fn().mockResolvedValue(subscriber);
    oa.followers = jest.fn().mockResolvedValue({ count: 1, data: { openid: [official] }, next_openid: '' });
    oa.batch = jest.fn().mockResolvedValue([subscriber]);
    await followers.sync();
  });

  afterEach(async () => {
    await db.auditLog.deleteMany({ where: { operatorId: otherId } });
    await db.user.deleteMany({ where: { id: userId } });
    await db.wechatOfficialFollower.deleteMany({ where: { appId: oa.appId } });
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    if (otherId) await db.user.delete({ where: { id: otherId } });
    await app.close();
  });

  const timestamp = () => String(Math.floor(Date.now() / 1000));
  const signature = (...values: string[]) => createHash('sha1').update([oa.token, 'nonce', ...values].sort().join('')).digest('hex');
  function push(event: string, extra = '', invalid = false, at = timestamp()) {
    const xml = Buffer.from('<xml><MsgType>event</MsgType><Event><![CDATA[' + event +
      ']]></Event><CreateTime>' + at + '</CreateTime><FromUserName>' + official + '</FromUserName>' + extra + '</xml>');
    const header = randomBytes(20);
    header.writeUInt32BE(xml.length, 16);
    const plain = Buffer.concat([header, xml, Buffer.from(oa.appId)]);
    const pad = 32 - plain.length % 32;
    const aes = createCipheriv('aes-256-cbc', key, key.subarray(0, 16)).setAutoPadding(false);
    const encrypted = Buffer.concat([aes.update(Buffer.concat([plain, Buffer.alloc(pad, pad)])), aes.final()]).toString('base64');
    const time = timestamp();
    return http().post(callback).query({ timestamp: time, nonce: 'nonce', msg_signature: invalid ? 'invalid' : signature(time, encrypted) })
      .type('text/xml').send('<xml><Encrypt><![CDATA[' + encrypted + ']]></Encrypt></xml>');
  }

  async function approveTeam(operator = otherId) {
    const review = await openProfileReview(db, 'team', teamId, userId);
    await admin.auditTeam(operator, teamId, { action: 'approve' });
    return review.id;
  }

  it('validates the URL, rejects forged events and preserves consent across follow changes', async () => {
    const time = timestamp();
    await http().get(callback).query({ timestamp: time, nonce: 'nonce', echostr: 'ok', signature: signature(time) }).expect(200, 'ok');
    await http().get(config).expect(401);
    await http().put(config).set('Authorization', auth()).send({ enabled: 'false' }).expect(400);
    await http().put(config).set('Authorization', auth(otherId)).send({ enabled: true, code: 'wx' }).expect(503);
    await toggle(true).expect(200);
    await push('unsubscribe', '', true).expect(403);
    expect(await followers.find(db, unionid)).toBeTruthy();
    await push('unsubscribe').expect(200, 'success');
    await push('unsubscribe').expect(200, 'success');
    await push('subscribe', '', false, String(Number(time) - 1)).expect(200);
    expect(await followers.find(db, unionid)).toBeNull();
    const state = await http().post(config + '/refresh').set('Authorization', auth()).send({}).expect(201);
    expect(state.body.data).toMatchObject({ enabled: true, following: false });
    expect(await task(await approveTeam())).toBeNull();
    await push('subscribe', '', false, String(Number(timestamp()) + 1)).expect(200, 'success');
    await followers.sync();
    expect((await http().get(config).set('Authorization', auth())).body.data).toMatchObject({ enabled: true, following: true });
  });

  it.each(['player', 'team', 'agent'] as const)('sends one rejection then one approval for %s with a single consent', async kind => {
    const profileId = kind === 'team' ? teamId : kind === 'player'
      ? (await db.playerProfile.create({ data: { userId, realName: '球员', nationality: '中国', idNumber: '', gender: 1,
        birthDate: new Date('2000-01-01'), height: 180, weight: 75, preferredFoot: '右脚', hukouProvince: '', matchTypes: [] } })).id
      : (await db.agentProfile.create({ data: { userId, subjectType: 'person', name: '经纪人', locationProvince: '',
        locationCity: '', resources: [], galleryUrls: [] } })).id;
    const role = { player: '球员', team: '球队', agent: '经纪人' }[kind];
    const consent = await toggle(true).expect(200);
    expect(consent.body.data).toMatchObject({ enabled: true, following: true, verified: true });
    expect(JSON.stringify(consent.body)).not.toContain(official);
    let firstId = 0;
    for (const action of ['reject', 'approve'] as const) {
      const where = { id: profileId };
      const data = { auditStatus: 0 };
      const { id } = await openProfileReview(db, kind, profileId, userId);
      const dto = { action, reason: '隐私原因' };
      if (kind === 'team') {
        await db.teamProfile.update({ where, data });
        await admin.auditTeam(otherId, profileId, dto);
        await admin.auditTeam(otherId, profileId, dto);
      } else if (kind === 'player') {
        await db.playerProfile.update({ where, data });
        await admin.auditPlayer(otherId, profileId, dto);
      } else {
        const agent = await db.agentProfile.update({ where, data });
        await admin.auditAgent(otherId, profileId, { ...dto, updatedAt: agent.updatedAt.toISOString() });
      }
      expect((await task(id))?.status).toBe('pending');
      await Promise.all([queue.tick(), new DeliveryService(db, oa, followers).tick()]);
      const result = await task(id);
      expect(result?.status).toBe('accepted');
      const body = send.mock.calls[send.mock.calls.length - 1][0];
      const time = { value: expect.stringMatching(/^\d{4}年\d+月\d+日 \d\d:\d\d$/) };
      expect(body).toMatchObject({ touser: official, template_id: action === 'approve' ? 'pass' : 'fail',
        miniprogram: { appid: 'mini', pagepath: 'pages/profile/review-result/review-result?id=' + id } });
      expect(body.data).toEqual(action === 'approve' ? { thing9: { value: role }, time7: time }
        : { time8: time, thing10: { value: role + '资料认证' } });
      expect(JSON.stringify(body)).not.toContain(dto.reason);
      if (action === 'reject') firstId = id;
      const receipt = '<MsgID>' + result!.msgId + '</MsgID><Status>success</Status>';
      await push('TEMPLATESENDJOBFINISH', receipt).expect(200, 'success');
      await push('TEMPLATESENDJOBFINISH', receipt).expect(200);
      expect((await task(id))?.status).toBe('delivered');
    }
    expect(send).toHaveBeenCalledTimes(2);
    const url = '/api/v1/profile-reviews/' + firstId;
    expect((await http().get(url).set('Authorization', auth()).expect(200)).body.data.reason).toBe('隐私原因');
    await http().get(url).set('Authorization', auth(otherId)).expect(404);
  });

  it.each(['off', 'rebind', 'unfollow', 'mismatch'])('rechecks %s immediately before sending', async scenario => {
    await toggle(true).expect(200);
    const id = await approveTeam();
    if (scenario === 'off') await toggle(false).expect(200);
    if (scenario === 'rebind') await db.user.update({ where: { id: userId }, data: { openid: randomUUID() } });
    if (scenario === 'unfollow') await push('unsubscribe').expect(200);
    if (scenario === 'mismatch') oa.follower = jest.fn().mockResolvedValue({ ...subscriber, unionid: randomUUID() });
    await queue.tick();
    expect((await task(id))?.status).toBe('skipped');
    expect(send).not.toHaveBeenCalled();
  });

  it('rolls back the queue with the audit and ignores takedowns', async () => {
    await toggle(true).expect(200);
    await expect(approveTeam(0)).rejects.toThrow();
    const review = await db.profileReview.findFirstOrThrow({ where: { userId } });
    expect(review.outcome).toBeNull();
    expect(await task(review.id)).toBeNull();
    await admin.auditTeam(otherId, teamId, { action: 'takedown', reason: '撤下' });
    expect(await task(review.id)).toBeNull();
  });

  it('retries explicit transient errors with a stable ID and stops on ambiguous failures', async () => {
    await toggle(true).expect(200);
    const reviewId = await approveTeam();
    send.mockRejectedValueOnce(new WechatError(-1)).mockRejectedValueOnce(new Error('timeout'));
    await queue.tick();
    expect((await task(reviewId))?.status).toBe('pending');
    await db.reviewNotificationDelivery.update({ where: { reviewId }, data: { availableAt: new Date(0) } });
    await queue.tick();
    await queue.tick();
    expect((await task(reviewId))?.status).toBe('unconfirmed');
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0].client_msg_id).toBe(send.mock.calls[1][0].client_msg_id);
  });
});
