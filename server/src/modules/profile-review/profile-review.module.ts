import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ProfileReviewController } from './profile-review.controller';
import { ProfileReviewService } from './profile-review.service';

@Module({
  imports: [PrismaModule],
  controllers: [ProfileReviewController],
  providers: [ProfileReviewService],
})
export class ProfileReviewModule {}
