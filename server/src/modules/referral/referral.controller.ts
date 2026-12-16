import { Controller, DefaultValuePipe, Get, ParseIntPipe, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReferralService } from './referral.service';

@Controller('referrals')
export class ReferralController {
  constructor(private readonly referralService: ReferralService) {}

  @Get('tasks')
  getTasks(@CurrentUser() user: { id: number }, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number) {
    return this.referralService.getProgress(user.id, page);
  }

  @Post('rewards/claim')
  claimRewards(@CurrentUser() user: { id: number }) {
    return this.referralService.claimRewards(user.id);
  }

  @Post('reward')
  claimReward(@CurrentUser() user: { id: number }) {
    return this.referralService.claimReward(user.id);
  }
}
