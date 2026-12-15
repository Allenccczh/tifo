import { ConfigService } from '@nestjs/config';
import type { ProfileReview } from '@prisma/client';
import { OfficialAccount } from './official-account';
import { message } from './delivery.service';

const config = {
  WECHAT_OA_ENABLED: 'true', WECHAT_APPID: 'mini', WECHAT_SECRET: 'mini-secret',
  WECHAT_OA_NAME: 'test', WECHAT_OA_APPID: 'oa', WECHAT_OA_SECRET: 'oa-secret',
  WECHAT_OA_TOKEN: 'test', WECHAT_OA_ENCODING_AES_KEY: 'a'.repeat(43),
  WECHAT_OA_REVIEW_APPROVED_TEMPLATE_ID: 'A', WECHAT_OA_REVIEW_REJECTED_TEMPLATE_ID: 'B',
  WECHAT_OA_TEST_USER_IDS: '', WECHAT_OA_ALLOW_ALL: 'false',
};

describe('OfficialAccount', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it('uses the OA credentials, shares a concurrent token fetch and preserves large message IDs', async () => {
    const oa = new OfficialAccount(new ConfigService(config));
    expect(oa.allows(1)).toBe(false);
    const fetch = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(Response.json({ access_token: 'oa-token' }))
      .mockImplementation(async () => new Response('{"errcode":0,"msgid":9876543210123456789}'));
    const ids = await Promise.all([oa.send({}), oa.send({})]);
    expect(ids).toEqual(['9876543210123456789', '9876543210123456789']);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({ appid: 'oa', secret: 'oa-secret' });
    expect(fetch.mock.calls[1][0]).toBe('https://api.weixin.qq.com/cgi-bin/message/template/send?access_token=oa-token');
  });

  it('blocks the obsolete rejection template and accepts only both configured templates', async () => {
    const oa = new OfficialAccount(new ConfigService(config));
    const templates = (field: string) => Response.json({ template_list: [
      { template_id: 'A', title: '账号审核通过通知', content: '{{time7.DATA}}{{thing9.DATA}}' },
      { template_id: 'B', title: '认证资料审核未通过通知', content: '{{time8.DATA}}{ {' + field + '.DATA} }' },
    ] });
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(Response.json({ access_token: 'mock' }))
      .mockResolvedValueOnce(templates('const6')).mockResolvedValueOnce(templates('thing10'));
    await expect(oa.verifyTemplates()).rejects.toThrow('Invalid review templates');
    await expect(oa.verifyTemplates()).resolves.toBeUndefined();
  });

  it('formats Beijing time across midnight and excludes job and cancellation outcomes', () => {
    const oa = new OfficialAccount(new ConfigService(config));
    const review = { id: 3, kind: 'player', outcome: 'approve', resolvedAt: new Date('2026-12-31T16:03:00Z') } as ProfileReview;
    expect(message(oa, review, 'user')?.data.time7?.value).toBe('2027年1月1日 00:03');
    expect(message(oa, { ...review, kind: 'job' }, 'user')).toBeUndefined();
    expect(message(oa, { ...review, outcome: 'cancel' }, 'user')).toBeUndefined();
  });
});
