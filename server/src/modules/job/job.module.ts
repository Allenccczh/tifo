import { Module } from '@nestjs/common';
import { JobController } from './job.controller';
import { JobService } from './job.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { TeamMemberModule } from '../team-member/team-member.module';
import { AuthModule } from '../auth/auth.module';
import { WechatModule } from '../../common/wechat/wechat.module';
import { JobReminderController } from './job-reminder.controller';
import { JobReminderService } from './job-reminder.service';
import { JobReminderWechatService } from './job-reminder-wechat.service';

@Module({
  imports: [PrismaModule, TeamMemberModule, AuthModule, WechatModule],
  controllers: [JobController, JobReminderController],
  providers: [JobService, JobReminderService, JobReminderWechatService],
  exports: [JobService],
})
export class JobModule {}
