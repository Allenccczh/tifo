import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ReviewNotificationSetting, User } from '@prisma/client';
import { createHash } from 'node:crypto';
import { WechatTokenCache } from '../../common/wechat/wechat-access-token.service';

export interface Follower {
  openid: string;
  subscribe: number;
  unionid?: string;
  subscribe_time?: number;
}

interface Template { template_id: string; title: string; content: string }
interface ApiResult { errcode?: number; msgid?: string }
export class WechatError extends Error {
  constructor(readonly code: number) { super('WeChat error ' + code); }
}

export const digest = (...parts: string[]) =>
  createHash('sha256').update(parts.join(':')).digest('hex');

@Injectable()
export class OfficialAccount {
  readonly appId: string;
  readonly miniId: string;
  readonly name: string;
  readonly token: string;
  readonly aes: string;
  readonly approved: string;
  readonly rejected: string;
  readonly enabled: boolean;
  private readonly tokens: WechatTokenCache;
  private readonly testUsers: Set<string>;
  private readonly allowAll: boolean;
  private verifiedUntil = 0;
  private checking?: Promise<void>;

  constructor(config: ConfigService) {
    const read = (key: string) => config.get<string>('WECHAT_OA_' + key, '').trim();
    this.appId = read('APPID');
    this.miniId = config.get<string>('WECHAT_APPID', '');
    this.name = read('NAME');
    this.token = read('TOKEN');
    this.aes = read('ENCODING_AES_KEY');
    this.approved = read('REVIEW_APPROVED_TEMPLATE_ID');
    this.rejected = read('REVIEW_REJECTED_TEMPLATE_ID');
    this.tokens = new WechatTokenCache(this.appId, read('SECRET'));
    this.allowAll = read('ALLOW_ALL') === 'true';
    this.testUsers = new Set(read('TEST_USER_IDS').split(',').map(id => id.trim()));
    this.enabled = read('ENABLED') === 'true' && this.tokens.enabled &&
      !!(this.name && this.token && this.approved && this.rejected && this.miniId &&
        this.appId !== this.miniId && config.get('WECHAT_SECRET')) &&
      /^[A-Za-z0-9+/]{43}$/.test(this.aes);
  }

  identityKey(openid: string, unionid: string) {
    return digest(this.miniId, openid, unionid);
  }

  consented(setting: ReviewNotificationSetting | null, user: Pick<User, 'openid' | 'unionid'>) {
    return !!(setting?.enabled && setting.appId === this.appId && user.unionid &&
      setting.identityKey === this.identityKey(user.openid, user.unionid));
  }

  allows(userId: number) {
    return this.enabled && (this.allowAll || this.testUsers.has(String(userId)));
  }

  private async request<T>(path: string, query: Record<string, string> = {}, body?: object): Promise<T> {
    if (!this.enabled) throw new Error('Official account disabled');
    const params = new URLSearchParams({ ...query, access_token: await this.tokens.getAccessToken() });
    const response = await fetch('https://api.weixin.qq.com/cgi-bin/' + path + '?' + params, {
      signal: AbortSignal.timeout(4000),
      ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error('WeChat HTTP ' + response.status);
    // MsgID may exceed Number.MAX_SAFE_INTEGER.
    const result: T & ApiResult = JSON.parse((await response.text()).replace(/("msgid"\s*:\s*)(\d+)/, '$1"$2"'));
    if (result.errcode) {
      if ([40001, 40014, 42001].includes(result.errcode)) this.tokens.invalidate();
      throw new WechatError(result.errcode);
    }
    return result;
  }

  async verifyTemplates() {
    if (Date.now() < this.verifiedUntil) return;
    return this.checking ??= this.request<{ template_list: Template[] }>('template/get_all_private_template')
      .then(({ template_list }) => {
        const matches = (id: string, title: string, ...keys: string[]) => template_list.some(t =>
          t.template_id === id && t.title === title && keys.every(key => t.content.replace(/\s/g, '').includes('{{' + key + '.DATA}}')));
        if (!matches(this.approved, '账号审核通过通知', 'thing9', 'time7') ||
            !matches(this.rejected, '认证资料审核未通过通知', 'time8', 'thing10')) {
          throw new Error('Invalid review templates');
        }
        this.verifiedUntil = Date.now() + 3600_000;
      }).finally(() => { this.checking = undefined; });
  }

  followers(next_openid: string) {
    return this.request<{ count: number; data?: { openid: string[] }; next_openid: string }>(
      'user/get', next_openid ? { next_openid } : {});
  }

  async batch(openids: string[]) {
    const { user_info_list } = await this.request<{ user_info_list: Follower[] }>('user/info/batchget', {}, {
      user_list: openids.map(openid => ({ openid, lang: 'zh_CN' })),
    });
    return user_info_list;
  }

  async follower(openid: string) {
    const result = await this.request<Follower>('user/info', { openid, lang: 'zh_CN' });
    if (result.openid !== openid) throw new Error('Unexpected follower');
    return result;
  }

  async send(body: object) {
    const result = await this.request<ApiResult>('message/template/send', {}, body);
    if (result.errcode !== 0 || !result.msgid) throw new Error('Missing message ID');
    return result.msgid;
  }
}
