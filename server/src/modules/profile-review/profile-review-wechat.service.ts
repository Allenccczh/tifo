import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import { WechatService } from '../auth/wechat.service';
import type { ProfileReviewKind } from './profile-review-round';

type ReviewMessage = {
  id: number;
  kind: ProfileReviewKind;
  outcome: 'approve' | 'reject';
  resolvedAt: Date;
};

@Injectable()
export class ProfileReviewWechatService {
  readonly templateId: string;
  readonly mode?: 'trial' | 'formal';
  private readonly logger = new Logger(ProfileReviewWechatService.name);

  constructor(
    config: ConfigService,
    private readonly wechat: WechatService,
    private readonly token: WechatAccessTokenService,
  ) {
    this.templateId = config.get<string>('PROFILE_REVIEW_TEMPLATE_ID', '').trim();
    const mode = config.get<string>('PROFILE_REVIEW_REMINDER_MODE');
    if (token.enabled && /^[\w-]{1,64}$/.test(this.templateId)
      && (mode === 'formal' || mode === 'trial')) this.mode = mode;
  }

  canSubscribe(openid?: string | null) {
    return Boolean(this.mode && openid && !openid.startsWith('phone_'));
  }

  async verifyIdentity(openid: string, code?: string) {
    if (!code || (await this.wechat.code2session(code)).openid !== openid) {
      throw new ForbiddenException('请使用绑定此账号的微信订阅');
    }
  }

  getAccessToken() {
    return this.token.getAccessToken();
  }

  async send(token: string, openid: string, review: ReviewMessage) {
    const chinaTime = new Date(review.resolvedAt.getTime() + 8 * 3600_000)
      .toISOString().slice(0, 19).replace('T', ' ');
    const payload = {
      touser: openid,
      template_id: this.templateId,
      miniprogram_state: this.mode,
      page: `pages/profile/review-result/review-result?id=${review.id}`,
      data: {
        thing2: { value: { player: '球员资料审核', team: '球队资料审核', agent: '经纪资料审核', job: '职位审核' }[review.kind] },
        phrase1: { value: review.outcome === 'approve' ? '通过' : '不通过' },
        date3: { value: chinaTime },
      },
    };
    try {
      const response = await fetch(`https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { errcode?: number };
      if (result.errcode === 0) return 'sent';
      if (result.errcode === 43101) return 'not_authorized';
      if (typeof result.errcode === 'number') {
        this.logger.warn(`WeChat rejected a profile review notification with code ${result.errcode}`);
        return 'failed';
      }
    } catch {
      this.logger.warn('WeChat profile review notification delivery could not be confirmed');
    }
    return 'unconfirmed';
  }
}
