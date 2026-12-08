import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { WechatModule } from '../../common/wechat/wechat.module';
import { AuthModule } from '../auth/auth.module';
import { ProfileReviewController } from './profile-review.controller';
import { ProfileReviewService } from './profile-review.service';
import { ProfileReviewWechatService } from './profile-review-wechat.service';

@Module({
  imports: [PrismaModule, WechatModule, AuthModule],
  controllers: [ProfileReviewController],
  providers: [ProfileReviewService, ProfileReviewWechatService],
})
export class ProfileReviewModule {}
