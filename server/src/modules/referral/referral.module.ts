import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ReferralController } from './referral.controller';
import { ReferralRewardAdminController } from './referral-reward-admin.controller';
import { ReferralService } from './referral.service';

@Module({
  imports: [PrismaModule],
  controllers: [ReferralController, ReferralRewardAdminController],
  providers: [ReferralService],
})
export class ReferralModule {}
