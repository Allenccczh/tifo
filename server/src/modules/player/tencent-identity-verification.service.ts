import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { faceid } from 'tencentcloud-sdk-nodejs-faceid';

export interface TencentIdentityVerificationResult {
  result: string;
  description: string;
  requestId?: string;
}

export class TencentIdentityVerificationError extends Error {
  constructor(
    readonly code?: string,
    readonly requestId?: string,
  ) {
    super('Tencent identity verification failed');
  }
}

@Injectable()
export class TencentIdentityVerificationService {
  private readonly logger = new Logger(TencentIdentityVerificationService.name);
  private readonly client?: InstanceType<typeof faceid.v20180301.Client>;

  constructor(config: ConfigService) {
    const secretId = config.get<string>('TENCENTCLOUD_SECRET_ID');
    const secretKey = config.get<string>('TENCENTCLOUD_SECRET_KEY');
    if (!secretId || !secretKey) return;

    this.client = new faceid.v20180301.Client({
      credential: { secretId, secretKey },
      region: '',
      profile: {
        httpProfile: {
          endpoint: 'faceid.tencentcloudapi.com',
          protocol: 'https://',
          reqMethod: 'POST',
          reqTimeout: 10,
        },
      },
    });
  }

  isConfigured(): boolean {
    return !!this.client;
  }

  async verify(realName: string, idNumber: string): Promise<TencentIdentityVerificationResult> {
    if (!this.client) throw new ServiceUnavailableException('实名认证服务尚未配置');

    try {
      const response = await this.client.IdCardVerification({ Name: realName, IdCard: idNumber });
      if (response.Result == null) {
        throw new TencentIdentityVerificationError('IncompleteResponse', response.RequestId);
      }
      return {
        result: response.Result,
        description: response.Description ?? '',
        requestId: response.RequestId,
      };
    } catch (error) {
      const details = error as { code?: unknown; requestId?: unknown; RequestId?: unknown };
      const code = typeof details.code === 'string' ? details.code : undefined;
      const requestId = typeof details.requestId === 'string'
        ? details.requestId
        : typeof details.RequestId === 'string' ? details.RequestId : undefined;
      this.logger.error(
        `IdCardVerification failed code=${code ?? 'NETWORK_ERROR'} requestId=${requestId ?? 'none'}`,
      );
      if (error instanceof TencentIdentityVerificationError) throw error;
      throw new TencentIdentityVerificationError(code, requestId);
    }
  }
}
