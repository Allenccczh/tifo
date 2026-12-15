import { Controller, Get, Param, ParseEnumPipe, ParseIntPipe, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProfileReviewService } from './profile-review.service';

enum ReviewKind { Player = 'player', Team = 'team', Agent = 'agent' }

@Controller('profile-reviews')
export class ProfileReviewController {
  constructor(private readonly reviews: ProfileReviewService) {}

  @Get('current/:kind')
  current(@CurrentUser() user: { id: number }, @Param('kind', new ParseEnumPipe(ReviewKind)) kind: ReviewKind) {
    return this.reviews.current(user.id, kind);
  }

  @Get(':id')
  detail(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.reviews.detail(user.id, id);
  }

  @Post('jobs/:id')
  jobReview(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.reviews.prepareJobReview(user.id, id);
  }
}
