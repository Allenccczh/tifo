import {
  BadRequestException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { refreshProfileScore, lockProfileForScore } from '../../common/utils/profile-score';
import { Prisma } from '@prisma/client';
import { decrypt, encrypt } from '../../common/utils/encryption';
import { getEncryptionKey } from '../../config/secrets.config';
import { VerifyPlayerIdentityDto } from './dto/verify-player-identity.dto';
import {
  chinaDateOnly,
  isValidChineseIdNumber,
  maskIdNumber,
  normalizeIdNumber,
} from './identity-verification.utils';
import {
  TencentIdentityVerificationError,
  TencentIdentityVerificationService,
} from './tencent-identity-verification.service';

const DAILY_ATTEMPT_LIMIT = 3;
const IN_PROGRESS_TTL_MS = 2 * 60 * 1000;
const NON_CHARGEABLE_RESULTS = new Set(['-2', '-3', '-4', '-5', '-6', '-7']);

export type PlayerIdentityVerificationStatus =
  | {
      verified: false;
      realName: string;
      idNumber: string;
      remainingAttempts: number;
    }
  | {
      verified: true;
      realName: string;
      idNumberMasked: string;
      verifiedAt: string;
      remainingAttempts: 0;
    };

@Injectable()
export class PlayerIdentityVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly tencent: TencentIdentityVerificationService,
  ) {}

  private get encryptionKey(): string {
    return getEncryptionKey(this.config);
  }

  private decryptIdNumber(value: string): string {
    if (!value) return value;
    try {
      return decrypt(value, this.encryptionKey);
    } catch {
      return value;
    }
  }

  private isToday(value: Date | null, today = chinaDateOnly()): boolean {
    return value?.toISOString().slice(0, 10) === today.toISOString().slice(0, 10);
  }

  private toStatus(profile: {
    realName: string;
    idNumber: string;
    identityVerifiedAt: Date | null;
    identityVerifyAttemptDate: Date | null;
    identityVerifyAttemptCount: number;
  }): PlayerIdentityVerificationStatus {
    const idNumber = this.decryptIdNumber(profile.idNumber);
    if (profile.identityVerifiedAt) {
      return {
        verified: true,
        realName: profile.realName,
        idNumberMasked: maskIdNumber(idNumber),
        verifiedAt: profile.identityVerifiedAt.toISOString(),
        remainingAttempts: 0,
      };
    }
    const used = this.isToday(profile.identityVerifyAttemptDate)
      ? profile.identityVerifyAttemptCount
      : 0;
    return {
      verified: false,
      realName: profile.realName,
      idNumber,
      remainingAttempts: Math.max(0, DAILY_ATTEMPT_LIMIT - used),
    };
  }

  async getStatus(userId: number): Promise<PlayerIdentityVerificationStatus> {
    const profile = await this.prisma.playerProfile.findUnique({
      where: { userId },
      select: {
        realName: true,
        idNumber: true,
        identityVerifiedAt: true,
        identityVerifyAttemptDate: true,
        identityVerifyAttemptCount: true,
      },
    });
    if (!profile) throw new NotFoundException('请先创建球员资料');
    return this.toStatus(profile);
  }

  private async reserveAttempt(userId: number) {
    const today = chinaDateOnly();
    const now = new Date();
    const staleBefore = new Date(now.getTime() - IN_PROGRESS_TTL_MS);
    const lockAvailable = {
      OR: [
        { identityVerificationInProgressAt: null },
        { identityVerificationInProgressAt: { lt: staleBefore } },
      ],
    };
    const reset = await this.prisma.playerProfile.updateMany({
      where: {
        userId,
        identityVerifiedAt: null,
        AND: [
          lockAvailable,
          {
            OR: [
              { identityVerifyAttemptDate: null },
              { identityVerifyAttemptDate: { not: today } },
            ],
          },
        ],
      },
      data: {
        identityVerifyAttemptDate: today,
        identityVerifyAttemptCount: 1,
        identityVerificationInProgressAt: now,
      },
    });

    if (reset.count === 0) {
      const increment = await this.prisma.playerProfile.updateMany({
        where: {
          userId,
          identityVerifiedAt: null,
          identityVerifyAttemptDate: today,
          identityVerifyAttemptCount: { lt: DAILY_ATTEMPT_LIMIT },
          ...lockAvailable,
        },
        data: {
          identityVerifyAttemptCount: { increment: 1 },
          identityVerificationInProgressAt: now,
        },
      });
      if (increment.count === 0) {
        const profile = await this.prisma.playerProfile.findUnique({
          where: { userId },
          select: { identityVerifiedAt: true, identityVerificationInProgressAt: true },
        });
        if (!profile) throw new NotFoundException('请先创建球员资料');
        if (profile.identityVerifiedAt) return { status: await this.getStatus(userId) };
        if (profile.identityVerificationInProgressAt
          && profile.identityVerificationInProgressAt >= staleBefore) {
          throw new HttpException('实名认证正在处理中，请勿重复提交', 409);
        }
        throw new HttpException('今日实名认证次数已用完，请明日再试', 429);
      }
    }

    const status = await this.getStatus(userId);
    return { status };
  }

  private async releaseAttempt(userId: number) {
    await this.prisma.playerProfile.updateMany({
      where: {
        userId,
        identityVerifiedAt: null,
        identityVerifyAttemptDate: chinaDateOnly(),
        identityVerifyAttemptCount: { gt: 0 },
      },
      data: {
        identityVerifyAttemptCount: { decrement: 1 },
        identityVerificationInProgressAt: null,
      },
    });
  }

  private async clearInProgress(userId: number) {
    await this.prisma.playerProfile.updateMany({
      where: { userId, identityVerificationInProgressAt: { not: null } },
      data: { identityVerificationInProgressAt: null },
    });
  }

  async verify(userId: number, dto: VerifyPlayerIdentityDto): Promise<PlayerIdentityVerificationStatus> {
    const realName = dto.realName.trim();
    const idNumber = normalizeIdNumber(dto.idNumber);
    if (!realName) throw new BadRequestException('请输入真实姓名');
    if (!isValidChineseIdNumber(idNumber)) {
      throw new BadRequestException('请输入有效的18位身份证号');
    }
    const current = await this.getStatus(userId);
    if (current.verified) return current;
    if (!this.tencent.isConfigured()) {
      throw new ServiceUnavailableException('实名认证服务尚未配置');
    }

    const reserved = await this.reserveAttempt(userId);
    if (reserved.status.verified) return reserved.status;

    let result;
    try {
      result = await this.tencent.verify(realName, idNumber);
    } catch (error) {
      if (error instanceof TencentIdentityVerificationError && error.code) {
        await this.releaseAttempt(userId);
        const configurationError = error.code.startsWith('AuthFailure.')
          || error.code.startsWith('UnauthorizedOperation.')
          || error.code === 'FailedOperation.StsUnAuthErrError';
        throw new ServiceUnavailableException(
          configurationError ? '实名认证服务配置异常，请联系客服' : '实名认证服务暂时不可用，请稍后重试',
        );
      }
      await this.clearInProgress(userId);
      throw new ServiceUnavailableException('实名认证服务暂时不可用，请稍后重试');
    }

    if (result.result === '0') {
      await this.prisma.$transaction(async (tx) => {
        await lockProfileForScore(tx, 'player', userId, 'userId');
        const written = await tx.playerProfile.updateMany({
          where: { userId, identityVerifiedAt: null },
          data: {
            realName,
            idNumber: encrypt(idNumber, this.encryptionKey),
            identityVerifiedAt: new Date(),
            identityVerificationRequestId: result.requestId,
            identityVerificationInProgressAt: null,
            isVerified: true,
          },
        });
        if (written.count) {
          const profile = await tx.playerProfile.findUniqueOrThrow({ where: { userId }, select: { id: true } });
          await refreshProfileScore(tx, 'player', profile.id);
        }
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
      return this.getStatus(userId);
    }

    if (NON_CHARGEABLE_RESULTS.has(result.result)) {
      await this.releaseAttempt(userId);
    } else {
      await this.clearInProgress(userId);
    }

    if (result.result === '-1') {
      const status = await this.getStatus(userId);
      throw new UnprocessableEntityException(
        `姓名与身份证号不一致，今日还可尝试 ${status.remainingAttempts} 次`,
      );
    }
    if (result.result === '-2') throw new UnprocessableEntityException('身份证号格式不正确');
    if (result.result === '-3') throw new UnprocessableEntityException('姓名格式不正确');
    if (result.result === '-5') throw new UnprocessableEntityException('权威库中未查询到该身份证记录');
    if (result.result === '-7') throw new HttpException('腾讯云今日认证次数已达上限，请明日再试', 429);
    if (result.result === '-4' || result.result === '-6') {
      throw new ServiceUnavailableException('实名认证服务正在维护，请稍后重试');
    }
    throw new ServiceUnavailableException('实名认证服务返回未知结果，请稍后重试');
  }
}
