import { ConfigService } from '@nestjs/config';
import { WechatAccessTokenService } from './wechat-access-token.service';

const jsonResponse = (data: unknown) => ({ json: async () => data });

describe('WechatAccessTokenService', () => {
  let fetchMock: jest.Mock;
  let service: WechatAccessTokenService;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    const config = {
      get: (key: string) => (key === 'WECHAT_APPID' ? 'wx-appid' : 'wx-secret'),
    } as unknown as ConfigService;
    service = new WechatAccessTokenService(config);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fetches stable_token and caches it', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ access_token: 'token-123', expires_in: 7200 }),
    );

    await expect(service.getAccessToken()).resolves.toBe('token-123');
    await expect(service.getAccessToken()).resolves.toBe('token-123');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.weixin.qq.com/cgi-bin/stable_token',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          grant_type: 'client_credential',
          appid: 'wx-appid',
          secret: 'wx-secret',
          force_refresh: false,
        }),
      }),
    );
  });

  it('throws when WeChat does not return an access token', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ errcode: 40013, errmsg: 'invalid appid' }),
    );

    await expect(service.getAccessToken()).rejects.toThrow(
      'access_token fetch failed: invalid appid',
    );
  });
});
