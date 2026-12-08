import { ConfigService } from '@nestjs/config';
import { WechatAccessTokenService } from '../common/wechat/wechat-access-token.service';
import { PrismaService } from '../prisma/prisma.service';
import { WechatService } from './auth/wechat.service';
import { ChatGateway } from './chat/chat.gateway';
import { ChatReminderService } from './chat/chat-reminder.service';
import { JobReminderService } from './job/job-reminder.service';
import { JobReminderWechatService } from './job/job-reminder-wechat.service';
import { TeamMatchReminderService } from './match/team-match-reminder.service';
import { TeamMatchReminderWechat } from './match/team-match-reminder-wechat.service';
import { ProfileReviewService } from './profile-review/profile-review.service';
import { ProfileReviewWechatService } from './profile-review/profile-review-wechat.service';

describe('WeChat subscription trial', () => {
  const templateId = 'test-template';
  const config = new ConfigService({
    WECHAT_APPID: 'test-app', WECHAT_SECRET: 'test-secret',
    CHAT_REMINDER_MODE: 'trial', CHAT_REMINDER_TEMPLATE_ID: templateId,
    JOB_REMINDER_MODE: 'trial', JOB_REMINDER_TEMPLATE_ID: templateId,
    MATCH_REMINDER_MODE: 'trial', MATCH_REMINDER_TEMPLATE_ID: templateId,
    PROFILE_REVIEW_REMINDER_MODE: 'trial', PROFILE_REVIEW_TEMPLATE_ID: templateId,
  });

  it.each([41, 93])('opens all four subscription surfaces for bound account %i', async (userId) => {
    const user = { id: userId, openid: `wechat-${userId}`, isActive: true };
    const review = { id: 7, userId, kind: 'player', outcome: null };
    const db = {
      user: { findUnique: jest.fn().mockResolvedValue(user), findFirst: jest.fn().mockResolvedValue(user) },
      chatReminder: { findUnique: jest.fn().mockResolvedValue(null) },
      jobReminder: { findUnique: jest.fn().mockResolvedValue(null) },
      teamMatchReminder: { findUnique: jest.fn().mockResolvedValue(null) },
      profileReview: { findFirst: jest.fn().mockResolvedValue(review) },
    } as unknown as PrismaService;
    const auth = {} as WechatService;
    const token = new WechatAccessTokenService(config);
    const chat = new ChatReminderService(db, config, auth, token, {} as ChatGateway);
    const jobWechat = new JobReminderWechatService(config, auth, token);
    const job = new JobReminderService(db, jobWechat);
    const matchWechat = new TeamMatchReminderWechat(config, auth, token);
    const match = new TeamMatchReminderService(db, matchWechat);
    const profileWechat = new ProfileReviewWechatService(config, auth, token);
    const profile = new ProfileReviewService(db, profileWechat);

    await expect(chat.status(userId)).resolves.toMatchObject({ mode: 'wechat', templateId });
    await expect(job.status(userId)).resolves.toMatchObject({ mode: 'wechat', templateId });
    await expect(match.status(userId)).resolves.toMatchObject({ enabled: true, templateId });
    await expect(profile.current(userId, 'player')).resolves.toMatchObject({ templateId });
  });
});
