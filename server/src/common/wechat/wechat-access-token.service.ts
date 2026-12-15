import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface AccessTokenResult {
  access_token?: string;
  expires_in?: number;
  errmsg?: string;
}

export class WechatTokenCache {
  private tokenCache?: { token: string; expiresAt: number };
  private fetching?: Promise<string>;

  constructor(private readonly appId: string, private readonly appSecret: string) {}

  invalidate() {
    this.tokenCache = undefined;
  }

  get enabled(): boolean {
    return !!(this.appId && this.appSecret);
  }

  async getAccessToken(): Promise<string> {
    if (this.tokenCache && this.tokenCache.expiresAt > Date.now() + 60_000) {
      return this.tokenCache.token;
    }

    return this.fetching ??= this.fetchToken().finally(() => { this.fetching = undefined; });
  }

  private async fetchToken() {
    const response = await fetch(
      'https://api.weixin.qq.com/cgi-bin/stable_token',
      {
        method: 'POST',
        signal: AbortSignal.timeout(4000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'client_credential',
          appid: this.appId,
          secret: this.appSecret,
          force_refresh: false,
        }),
      },
    );
    const data = (await response.json()) as AccessTokenResult;
    if (!data.access_token) {
      throw new Error(`access_token fetch failed: ${data.errmsg ?? 'unknown'}`);
    }

    this.tokenCache = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in ?? 7200) * 1000,
    };
    return data.access_token;
  }
}

@Injectable()
export class WechatAccessTokenService extends WechatTokenCache {
  constructor(config: ConfigService) {
    super(config.get<string>('WECHAT_APPID', ''), config.get<string>('WECHAT_SECRET', ''));
  }
}
