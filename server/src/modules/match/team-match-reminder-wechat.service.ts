import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Match } from '@prisma/client';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import { WechatService } from '../auth/wechat.service';
import { matchReminderSettings } from './match-reminder-publication';

type Schedule = Pick<Match, 'id' | 'competition' | 'matchDate' | 'matchTime' | 'venue'>;

@Injectable()
export class TeamMatchReminderWechat {
  readonly settings: ReturnType<typeof matchReminderSettings>;
  private readonly logger = new Logger(TeamMatchReminderWechat.name);

  constructor(config: ConfigService, private readonly auth: WechatService, private readonly token: WechatAccessTokenService) {
    this.settings = matchReminderSettings(config);
  }

  canSubscribe(openid?: string) {
    return Boolean(this.settings.mode && openid && !openid.startsWith('phone_'));
  }

  async verifyIdentity(openid: string, code: string) {
    if ((await this.auth.code2session(code)).openid !== openid) throw new ForbiddenException('请使用绑定此账号的微信订阅');
  }

  getToken() {
    return this.token.getAccessToken();
  }

  async send(token: string, openid: string, match: Schedule, teamId: number) {
    const thing = (value: string) => ({ value: [...value.trim()].slice(0, 20).join('') });
    const [year, month, day] = match.matchDate.split('-');
    const payload = {
      touser: openid,
      template_id: this.settings.templateId,
      miniprogram_state: this.settings.mode,
      page: `pages/home/match-detail/detail?id=${match.id}&teamId=${teamId}`,
      data: {
        thing10: thing(match.competition),
        time2: { value: `${year}年${Number(month)}月${Number(day)}日 ${match.matchTime}` },
        thing3: thing(match.venue),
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
      if (result.errcode === 43101) return 'no_authorization';
      if (typeof result.errcode === 'number') {
        this.logger.warn(`WeChat rejected a new match reminder with code ${result.errcode}`);
        return 'failed';
      }
    } catch {
      this.logger.warn('WeChat new match reminder delivery could not be confirmed');
    }
    return 'unconfirmed';
  }
}
