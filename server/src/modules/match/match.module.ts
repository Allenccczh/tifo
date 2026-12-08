import { Module } from '@nestjs/common';
import { MatchController } from './match.controller';
import { MatchService } from './match.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { WechatModule } from '../../common/wechat/wechat.module';
import { AuthModule } from '../auth/auth.module';
import { TeamMatchReminderController } from './team-match-reminder.controller';
import { TeamMatchReminderService } from './team-match-reminder.service';
import { TeamMatchReminderWechat } from './team-match-reminder-wechat.service';

@Module({
  imports: [PrismaModule, AuthModule, WechatModule],
  controllers: [MatchController, TeamMatchReminderController],
  providers: [MatchService, TeamMatchReminderService, TeamMatchReminderWechat],
})
export class MatchModule {}
