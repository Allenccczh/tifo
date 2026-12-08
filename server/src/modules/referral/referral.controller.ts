import { Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReferralService } from './referral.service';

@Controller('referrals')
export class ReferralController {
  constructor(private readonly referralService: ReferralService) {}

  @Get('tasks')
  getTasks(@CurrentUser() user: { id: number }) {
    return this.referralService.getTasks(user.id);
  }

  @Post('reward')
  claimReward(@CurrentUser() user: { id: number }) {
    return this.referralService.claimReward(user.id);
  }
}
