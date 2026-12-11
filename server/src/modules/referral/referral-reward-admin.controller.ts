import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReferralService } from './referral.service';
import {
  BatchCreateReferralRewardLinksDto,
  ListReferralRewardLinksDto,
} from './dto/referral-reward-admin.dto';

@Roles('admin')
@Controller('admin/referral-rewards')
export class ReferralRewardAdminController {
  constructor(private readonly referralService: ReferralService) {}

  @Get()
  list(@Query() dto: ListReferralRewardLinksDto) {
    return this.referralService.listLinksForAdmin(dto);
  }

  @Post('batch')
  batchCreate(
    @CurrentUser() user: { id: number },
    @Body() dto: BatchCreateReferralRewardLinksDto,
  ) {
    return this.referralService.batchCreateLinks(user.id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.referralService.deleteLink(user.id, id);
  }
}
