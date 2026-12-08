import { BadRequestException } from '@nestjs/common';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import { ContentSecurityService } from './content-security.service';
import { PrismaService } from '../../prisma/prisma.service';

type FetchMock = jest.Mock<Promise<{ json: () => Promise<unknown> }>>;

const jsonResponse = (data: unknown) => ({ json: async () => data });

function buildService(opts?: {
  appId?: string;
  appSecret?: string;
  openid?: string | null;
}) {
  const accessToken = {
    enabled:
      (opts?.appId ?? 'wx-appid') !== '' &&
      (opts?.appSecret ?? 'wx-secret') !== '',
    getAccessToken: jest.fn().mockResolvedValue('token-123'),
  } as unknown as WechatAccessTokenService;

  const prisma = {
    user: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          opts && 'openid' in opts
            ? { openid: opts.openid }
            : { openid: 'o-1' },
        ),
    },
  } as unknown as PrismaService;

  return new ContentSecurityService(accessToken, prisma);
}

describe('ContentSecurityService', () => {
  let fetchMock: FetchMock;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('assertTextSafe', () => {
    it('passes clean text', async () => {
      const service = buildService();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ errcode: 0, result: { suggest: 'pass' } }),
      );

      await expect(service.assertTextSafe('你好', 1)).resolves.toBeUndefined();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const checkUrl = fetchMock.mock.calls[0][0] as string;
      expect(checkUrl).toContain('msg_sec_check');
      expect(checkUrl).toContain('access_token=token-123');
    });

    it('rejects risky text (suggest=risky)', async () => {
      const service = buildService();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ errcode: 0, result: { suggest: 'risky' } }),
      );

      await expect(
        service.assertTextSafe('违规内容', 1),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects risky text (legacy errcode 87014)', async () => {
      const service = buildService();
      fetchMock.mockResolvedValueOnce(jsonResponse({ errcode: 87014 }));

      await expect(
        service.assertTextSafe('违规内容', 1),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('joins multiple parts and skips empty ones', async () => {
      const service = buildService();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ errcode: 0, result: { suggest: 'pass' } }),
      );

      await service.assertTextSafe(['a', '', null, '  ', 'b'], 1);
      const body = JSON.parse(
        (fetchMock.mock.calls[0][1] as RequestInit).body as string,
      );
      expect(body.content).toBe('a\nb');
      expect(body.openid).toBe('o-1');
    });

    it('is a no-op when all parts are empty (no network call)', async () => {
      const service = buildService();
      await service.assertTextSafe(['', '   ', null], 1);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('is a no-op when credentials are missing', async () => {
      const service = buildService({ appId: '', appSecret: '' });
      await service.assertTextSafe('anything', 1);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('fails open on a network/API error', async () => {
      const service = buildService();
      fetchMock.mockRejectedValue(new Error('network down'));
      await expect(service.assertTextSafe('hi', 1)).resolves.toBeUndefined();
    });

    it('fails open when the openid lookup throws', async () => {
      const service = buildService();
      const prisma = (
        service as unknown as { prisma: { user: { findUnique: jest.Mock } } }
      ).prisma;
      prisma.user.findUnique.mockRejectedValueOnce(new Error('db down'));
      await expect(service.assertTextSafe('hi', 1)).resolves.toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('assertImageSafe', () => {
    it('passes a clean image', async () => {
      const service = buildService();
      fetchMock.mockResolvedValueOnce(jsonResponse({ errcode: 0 }));

      await expect(
        service.assertImageSafe(Buffer.from('img'), 'image/png', 1),
      ).resolves.toBeUndefined();
      expect(fetchMock.mock.calls[0][0]).toContain('img_sec_check');
    });

    it('rejects a risky image', async () => {
      const service = buildService();
      fetchMock.mockResolvedValueOnce(jsonResponse({ errcode: 87014 }));

      await expect(
        service.assertImageSafe(Buffer.from('img'), 'image/png', 1),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('is a no-op for empty buffers', async () => {
      const service = buildService();
      await service.assertImageSafe(Buffer.alloc(0), 'image/png', 1);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('skips (allows) images larger than the sync img_sec_check limit', async () => {
      const service = buildService();
      const big = Buffer.alloc(1024 * 1024 + 1);
      await expect(
        service.assertImageSafe(big, 'image/png', 1),
      ).resolves.toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('fails open on a network/API error', async () => {
      const service = buildService();
      fetchMock.mockRejectedValue(new Error('boom'));
      await expect(
        service.assertImageSafe(Buffer.from('img'), 'image/png', 1),
      ).resolves.toBeUndefined();
    });
  });
});
