import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WechatAccessTokenService } from '../../common/wechat/wechat-access-token.service';
import { WechatService } from '../auth/wechat.service';

export type JobReminderOutcome = 'sent' | 'rejected' | 'failed' | 'unconfirmed';
export type JobReminderMessage = {
  jobId: number;
  title: string;
  teamName: string;
  location: string;
};

@Injectable()
export class JobReminderWechatService {
  readonly templateId: string;
  readonly mode?: 'trial' | 'formal';
  private readonly logger = new Logger(JobReminderWechatService.name);

  constructor(
    config: ConfigService,
    private readonly wechat: WechatService,
    private readonly token: WechatAccessTokenService,
  ) {
    this.templateId = config.get<string>('JOB_REMINDER_TEMPLATE_ID', '').trim();
    const mode = config.get<string>('JOB_REMINDER_MODE');
    if (token.enabled && /^[\w-]{1,64}$/.test(this.templateId)
      && (mode === 'formal' || mode === 'trial')) this.mode = mode;
  }

  usableOpenid(openid: string) {
    return Boolean(openid && !openid.startsWith('phone_'));
  }

  async verifyIdentity(openid: string, code?: string) {
    if (!code || (await this.wechat.code2session(code)).openid !== openid) {
      throw new ForbiddenException('请使用绑定此账号的微信订阅');
    }
  }

  getAccessToken() {
    return this.token.getAccessToken();
  }

  async send(token: string, openid: string, job: JobReminderMessage): Promise<JobReminderOutcome> {
    const thing = (value: string) => ({ value: [...value.trim()].slice(0, 20).join('') });
    const payload = {
      touser: openid,
      template_id: this.templateId,
      miniprogram_state: this.mode,
      page: `pages/home/job-detail/detail?id=${job.jobId}&fromReminder=1`,
      data: { thing1: thing(job.title), thing9: thing(job.teamName), thing6: thing(job.location) },
    };
    try {
      const response = await fetch(`https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { errcode?: number };
      if (result.errcode === 0) return 'sent';
      if (result.errcode === 43101) return 'rejected';
      if (typeof result.errcode === 'number') {
        this.logger.warn(`WeChat rejected a new job notification with code ${result.errcode}`);
        return 'failed';
      }
    } catch {
      this.logger.warn('WeChat new job notification delivery could not be confirmed');
    }
    return 'unconfirmed';
  }
}
