import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, UseGuards,
} from '@nestjs/common';
import { TeamMemberService } from './team-member.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt.guard';
import { InviteDto } from './dto/invite.dto';
import { RespondDto } from './dto/respond.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { RequestJoinDto } from './dto/request-join.dto';

@Controller('team-members')
export class TeamMemberController {
  constructor(private readonly service: TeamMemberService) {}

  @Post('invite')
  invite(@CurrentUser() user: { id: number }, @Body() dto: InviteDto) {
    return this.service.invite(user.id, dto);
  }

  @Post('request')
  requestJoin(@CurrentUser() user: { id: number }, @Body() dto: RequestJoinDto) {
    return this.service.requestJoin(user.id, dto.teamId);
  }

  @Get('requests/mine')
  joinRequestsMine(@CurrentUser() user: { id: number }) {
    return this.service.listJoinRequests(user.id);
  }

  @Get('requests/sent')
  joinRequestsSent(@CurrentUser() user: { id: number }) {
    return this.service.listMySentRequests(user.id);
  }

  @Get('notifications/count')
  notifications(@CurrentUser() user: { id: number }) {
    return this.service.notificationCounts(user.id);
  }

  @Put(':id/approve')
  approve(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondDto,
  ) {
    return this.service.approveRequest(user.id, id, dto);
  }

  @Put(':id/respond')
  respond(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondDto,
  ) {
    return this.service.respond(user.id, id, dto);
  }

  @Delete(':id/leave')
  leave(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.service.leave(user.id, id);
  }

  @Delete(':id/remove')
  remove(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.service.removeMember(user.id, id);
  }

  @Put(':id/role')
  updateRole(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.service.updateRole(user.id, id, dto);
  }

  @Get('invitations/mine')
  invitationsMine(@CurrentUser() user: { id: number }) {
    return this.service.listMyInvitations(user.id);
  }

  @Get('mine')
  mine(@CurrentUser() user: { id: number }) {
    return this.service.listMyTeamIdentities(user.id);
  }

  @Public()
  @Get('by-player/:playerId')
  @UseGuards(OptionalJwtAuthGuard)
  byPlayer(@Param('playerId', ParseIntPipe) playerId: number, @CurrentUser() user?: { id: number }) {
    return this.service.listTeamsForPlayer(playerId, user?.id);
  }

  @Public()
  @Get('by-team/:teamId')
  @UseGuards(OptionalJwtAuthGuard)
  byTeam(@Param('teamId', ParseIntPipe) teamId: number, @CurrentUser() user?: { id: number }) {
    return this.service.listMembersForTeam(teamId, user?.id);
  }
}
