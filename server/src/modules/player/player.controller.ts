import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt.guard';
import { Controller, Get, Post, Put, Delete, Body, Param, Query, ParseIntPipe, UseGuards } from '@nestjs/common';
import { PlayerService } from './player.service';
import { CreatePlayerDto } from './dto/create-player.dto';
import { UpdatePlayerDto } from './dto/update-player.dto';
import { PatchPlayerDto } from './dto/patch-player.dto';
import { PlayerFilterDto } from './dto/player-filter.dto';
import { SaveDraftDto } from './dto/save-draft.dto';
import { VerifyPlayerIdentityDto } from './dto/verify-player-identity.dto';
import { PlayerIdentityVerificationService } from './player-identity-verification.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';

@Controller('players')
export class PlayerController {
  constructor(
    private playerService: PlayerService,
    private identityVerification: PlayerIdentityVerificationService,
  ) {}

  @Post()
  create(
    @CurrentUser() user: { id: number },
    @Body() dto: CreatePlayerDto,
  ) {
    return this.playerService.create(user.id, dto);
  }

  @Get('me')
  findMyProfile(@CurrentUser() user: { id: number }) {
    return this.playerService.findMyProfile(user.id);
  }

  @Put('me')
  updateMyProfile(
    @CurrentUser() user: { id: number },
    @Body() dto: UpdatePlayerDto,
  ) {
    return this.playerService.updateMyProfile(user.id, dto);
  }

  @Put('me/partial')
  patchMyProfile(
    @CurrentUser() user: { id: number },
    @Body() dto: PatchPlayerDto,
  ) {
    return this.playerService.patchMyProfile(user.id, dto);
  }

  @Post('me/submit')
  submitForReview(@CurrentUser() user: { id: number }) {
    return this.playerService.submitForReview(user.id);
  }

  @Post('me/cancel-review')
  cancelReview(@CurrentUser() user: { id: number }) {
    return this.playerService.cancelReview(user.id);
  }

  @Get('me/identity-verification')
  getIdentityVerification(@CurrentUser() user: { id: number }) {
    return this.identityVerification.getStatus(user.id);
  }

  @Post('me/identity-verification')
  verifyIdentity(
    @CurrentUser() user: { id: number },
    @Body() dto: VerifyPlayerIdentityDto,
  ) {
    return this.identityVerification.verify(user.id, dto);
  }

  @Get('draft')
  getDraft(@CurrentUser() user: { id: number }) {
    return this.playerService.getDraft(user.id);
  }

  @Put('draft')
  saveDraft(
    @CurrentUser() user: { id: number },
    @Body() dto: SaveDraftDto,
  ) {
    return this.playerService.saveDraft(user.id, dto);
  }

  @Delete('draft')
  deleteDraft(@CurrentUser() user: { id: number }) {
    return this.playerService.deleteDraft(user.id);
  }

  @Public()
  @Get()
  findAll(@Query() filterDto: PlayerFilterDto) {
    return this.playerService.findAll(filterDto);
  }

  @Get('lookup')
  lookup(@Query('keyword') keyword: string) {
    return this.playerService.lookup(keyword);
  }

  @Public()
  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: { id: number },
  ) {
    return this.playerService.findOne(id, user?.id);
  }
}
