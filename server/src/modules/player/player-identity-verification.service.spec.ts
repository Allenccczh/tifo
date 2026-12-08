jest.mock('../../common/utils/profile-score', () => ({ refreshProfileScore: jest.fn(), lockProfileForScore: jest.fn() }));
import { ConfigService } from '@nestjs/config';
import { decrypt, encrypt } from '../../common/utils/encryption';
import { PlayerIdentityVerificationService } from './player-identity-verification.service';
import { TencentIdentityVerificationError } from './tencent-identity-verification.service';

describe('PlayerIdentityVerificationService', () => {
  const key = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const idNumber = '11010519491231002X';
  const today = new Date(`${new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())}T00:00:00.000Z`);

  const unverified = (attempts = 0) => ({
    realName: '张三',
    idNumber: encrypt(idNumber, key),
    identityVerifiedAt: null,
    identityVerifyAttemptDate: attempts ? today : null,
    identityVerifyAttemptCount: attempts,
  });

  function setup(result = { result: '0', description: '一致', requestId: 'request-1' }) {
    const prisma = {
      playerProfile: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
    } as any;
    prisma.$transaction = jest.fn((callback: any) => callback(prisma));
    prisma.playerProfile.findUniqueOrThrow = jest.fn().mockResolvedValue({ id: 1 });
    const config = { getOrThrow: jest.fn().mockReturnValue(key) } as unknown as ConfigService;
    const tencent = {
      isConfigured: jest.fn().mockReturnValue(true),
      verify: jest.fn().mockResolvedValue(result),
    } as any;
    const service = new PlayerIdentityVerificationService(prisma, config, tencent);
    return { service, prisma, tencent };
  }

  it('persists verified identity and grants the player V', async () => {
    const { service, prisma, tencent } = setup();
    const verifiedAt = new Date();
    prisma.playerProfile.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    prisma.playerProfile.findUnique
      .mockResolvedValueOnce(unverified())
      .mockResolvedValueOnce(unverified(1))
      .mockResolvedValueOnce({ ...unverified(1), identityVerifiedAt: verifiedAt });

    const status = await service.verify(7, { realName: ' 张三 ', idNumber: idNumber.toLowerCase(), consent: true });

    expect(tencent.verify).toHaveBeenCalledWith('张三', idNumber);
    const successWrite = prisma.playerProfile.updateMany.mock.calls[1][0];
    expect(successWrite.data).toEqual(expect.objectContaining({
      realName: '张三',
      identityVerificationRequestId: 'request-1',
      isVerified: true,
    }));
    expect(decrypt(successWrite.data.idNumber, key)).toBe(idNumber);
    expect(status).toEqual(expect.objectContaining({ verified: true, idNumberMasked: '110***********002X' }));
  });

  it('rejects an invalid checksum before reserving or calling Tencent', async () => {
    const { service, prisma, tencent } = setup();
    await expect(service.verify(7, {
      realName: '张三', idNumber: '110105194912310021', consent: true,
    })).rejects.toThrow('请输入有效的18位身份证号');
    expect(prisma.playerProfile.updateMany).not.toHaveBeenCalled();
    expect(tencent.verify).not.toHaveBeenCalled();
  });

  it('does not consume an attempt when Tencent credentials are not configured', async () => {
    const { service, prisma, tencent } = setup();
    prisma.playerProfile.findUnique.mockResolvedValueOnce(unverified());
    tencent.isConfigured.mockReturnValue(false);

    await expect(service.verify(7, { realName: '张三', idNumber, consent: true }))
      .rejects.toThrow('实名认证服务尚未配置');
    expect(prisma.playerProfile.updateMany).not.toHaveBeenCalled();
    expect(tencent.verify).not.toHaveBeenCalled();
  });

  it('reports mismatch and keeps the chargeable attempt', async () => {
    const { service, prisma } = setup({ result: '-1', description: '不一致', requestId: 'request-2' });
    prisma.playerProfile.updateMany.mockResolvedValueOnce({ count: 1 });
    prisma.playerProfile.findUnique
      .mockResolvedValueOnce(unverified())
      .mockResolvedValueOnce(unverified(1))
      .mockResolvedValueOnce(unverified(1));

    await expect(service.verify(7, { realName: '张三', idNumber, consent: true }))
      .rejects.toThrow('姓名与身份证号不一致，今日还可尝试 2 次');
    expect(prisma.playerProfile.updateMany).toHaveBeenCalledTimes(2);
  });

  it('releases a documented non-chargeable result', async () => {
    const { service, prisma } = setup({ result: '-5', description: '无记录', requestId: 'request-3' });
    prisma.playerProfile.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    prisma.playerProfile.findUnique
      .mockResolvedValueOnce(unverified())
      .mockResolvedValueOnce(unverified(1));

    await expect(service.verify(7, { realName: '张三', idNumber, consent: true }))
      .rejects.toThrow('权威库中未查询到该身份证记录');
    expect(prisma.playerProfile.updateMany.mock.calls[1][0].data)
      .toEqual({
        identityVerifyAttemptCount: { decrement: 1 },
        identityVerificationInProgressAt: null,
      });
  });

  it('blocks a fourth attempt without calling Tencent', async () => {
    const { service, prisma, tencent } = setup();
    prisma.playerProfile.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 });
    prisma.playerProfile.findUnique
      .mockResolvedValueOnce(unverified(3))
      .mockResolvedValueOnce(unverified(3));

    await expect(service.verify(7, { realName: '张三', idNumber, consent: true }))
      .rejects.toMatchObject({ status: 429 });
    expect(tencent.verify).not.toHaveBeenCalled();
  });

  it('returns an already verified status without another Tencent call', async () => {
    const { service, prisma, tencent } = setup();
    const profile = { ...unverified(1), identityVerifiedAt: new Date() };
    prisma.playerProfile.findUnique.mockResolvedValueOnce(profile);

    await expect(service.verify(7, { realName: '张三', idNumber, consent: true }))
      .resolves.toEqual(expect.objectContaining({ verified: true }));
    expect(tencent.verify).not.toHaveBeenCalled();
  });

  it('blocks a concurrent request while one verification is in progress', async () => {
    const { service, prisma, tencent } = setup();
    prisma.playerProfile.findUnique
      .mockResolvedValueOnce(unverified())
      .mockResolvedValueOnce({
        identityVerifiedAt: null,
        identityVerificationInProgressAt: new Date(),
      });
    prisma.playerProfile.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(service.verify(7, { realName: '张三', idNumber, consent: true }))
      .rejects.toMatchObject({ status: 409 });
    expect(tencent.verify).not.toHaveBeenCalled();
  });

  it('releases the attempt for a definite Tencent Cloud API error', async () => {
    const { service, prisma, tencent } = setup();
    prisma.playerProfile.findUnique
      .mockResolvedValueOnce(unverified())
      .mockResolvedValueOnce(unverified(1));
    prisma.playerProfile.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    tencent.verify.mockRejectedValue(
      new TencentIdentityVerificationError('UnauthorizedOperation.Nonactivated', 'request-4'),
    );

    await expect(service.verify(7, { realName: '张三', idNumber, consent: true }))
      .rejects.toThrow('实名认证服务配置异常，请联系客服');
    expect(prisma.playerProfile.updateMany.mock.calls[1][0].data)
      .toEqual(expect.objectContaining({ identityVerifyAttemptCount: { decrement: 1 } }));
  });
});
