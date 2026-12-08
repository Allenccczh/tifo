import { Controller, Get, Post, Put, Body, Param, Query, ParseIntPipe, UseGuards } from '@nestjs/common';
import { TeamService } from './team.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { TeamFilterDto } from './dto/team-filter.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt.guard';

@Controller('teams')
export class TeamController {
  constructor(private teamService: TeamService) {}

  @Post()
  create(
    @CurrentUser() user: { id: number },
    @Body() dto: CreateTeamDto,
  ) {
    return this.teamService.create(user.id, dto);
  }

  @Get('me')
  findMyProfile(@CurrentUser() user: { id: number }) {
    return this.teamService.findMyProfile(user.id);
  }

  @Put('me')
  updateMyProfile(
    @CurrentUser() user: { id: number },
    @Body() dto: CreateTeamDto,
  ) {
    return this.teamService.updateMyProfile(user.id, dto);
  }

  @Public()
  @Get()
  findAll(@Query() filterDto: TeamFilterDto) {
    return this.teamService.findAll(filterDto);
  }

  @Put('me/partial')
  saveMyProfile(@CurrentUser() user: { id: number }, @Body() dto: CreateTeamDto) {
    return this.teamService.saveMyProfile(user.id, dto);
  }

  @Post('me/submit')
  submitForReview(@CurrentUser() user: { id: number }) {
    return this.teamService.submitForReview(user.id);
  }

  @Post('me/cancel-review')
  cancelReview(@CurrentUser() user: { id: number }) {
    return this.teamService.cancelReview(user.id);
  }

  @Public()
  @Get('by-user/:userId')
  getTeamIdByUser(@Param('userId', ParseIntPipe) userId: number) {
    return this.teamService.getTeamIdByUser(userId);
  }

  @Public()
  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: { id: number },
  ) {
    return this.teamService.findOne(id, user?.id);
  }
}
