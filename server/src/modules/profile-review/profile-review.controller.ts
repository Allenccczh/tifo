import { Body, Controller, Get, Param, ParseEnumPipe, ParseIntPipe, Post } from '@nestjs/common';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProfileReviewService, type SubscriptionDecision } from './profile-review.service';

enum ReviewKind { Player = 'player', Team = 'team', Agent = 'agent' }

class ReviewDecisionDto implements SubscriptionDecision {
  @Matches(/^[a-z0-9-]{16,64}$/)
  attemptId: string;

  @Matches(/^[\w-]{1,64}$/)
  templateId: string;

  @IsIn(['accept', 'reject'])
  decision: 'accept' | 'reject';

  @IsOptional()
  @IsString()
  @MaxLength(128)
  code?: string;
}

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

  @Post(':id/decision')
  decision(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number, @Body() input: ReviewDecisionDto) {
    return this.reviews.recordDecision(user.id, id, input);
  }
}
