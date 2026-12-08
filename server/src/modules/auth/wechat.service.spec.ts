import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import { WechatService } from './wechat.service';

const jsonResponse = (data: unknown) => ({ json: async () => data });

describe('WechatService', () => {
  let fetchMock: jest.Mock;
  let accessToken: { getAccessToken: jest.Mock };
  let service: WechatService;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    accessToken = { getAccessToken: jest.fn().mockResolvedValue('token-123') };
    const config = {
      get: (key: string) => (key === 'WECHAT_APPID' ? 'wx-appid' : 'wx-secret'),
    } as unknown as ConfigService;
    service = new WechatService(
      config,
      accessToken as unknown as WechatAccessTokenService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('exchanges a phone code for the pure phone number', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        errcode: 0,
        phone_info: {
          phoneNumber: '86-13800000001',
          purePhoneNumber: '13800000001',
        },
      }),
    );

    await expect(service.getPhoneNumberByCode('phone-code')).resolves.toBe(
      '13800000001',
    );
    expect(accessToken.getAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=token-123',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ code: 'phone-code' }),
      }),
    );
  });

  it('rejects WeChat phone API errors', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ errcode: 40029, errmsg: 'invalid code' }),
    );

    await expect(
      service.getPhoneNumberByCode('bad-code'),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('rejects a successful response without a phone number', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ errcode: 0, phone_info: {} }));

    await expect(service.getPhoneNumberByCode('phone-code')).rejects.toThrow(
      'phone number missing',
    );
  });
});
