import {
  Controller,
  Get,
  Put,
  Post,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminFilterDto } from './dto/admin-filter.dto';
import { AuditActionDto, AuditAgentDto } from './dto/audit-action.dto';
import { UserFilterDto } from './dto/user-filter.dto';
import { EditUserDto } from './dto/edit-user.dto';
import { SetRoleVerificationDto } from './dto/set-role-verification.dto';
import {
  EditCustomCompetitionDto,
  MergeCustomCompetitionDto,
  PromoteCustomCompetitionDto,
} from './dto/custom-competition.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('players')
  getPlayers(@Query() dto: AdminFilterDto) {
    return this.adminService.getPlayers(dto);
  }

  @Get('teams')
  getTeams(@Query() dto: AdminFilterDto) {
    return this.adminService.getTeams(dto);
  }

  @Get('agents')
  getAgents(@Query() dto: AdminFilterDto) {
    return this.adminService.getAgents(dto);
  }

  @Get('agents/:id')
  getAgentDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getAgentDetail(id);
  }

  @Post('agents/:id/audit')
  auditAgent(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AuditAgentDto,
  ) {
    return this.adminService.auditAgent(user.id, id, dto);
  }

  @Get('players/:id')
  getPlayerDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getPlayerDetail(id);
  }

  @Get('teams/:id')
  getTeamDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getTeamDetail(id);
  }

  @Put('players/:id')
  editPlayer(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() data: any,
  ) {
    return this.adminService.editPlayer(user.id, id, data);
  }

  @Put('teams/:id')
  editTeam(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() data: any,
  ) {
    return this.adminService.editTeam(user.id, id, data);
  }

  @Post('players/:id/audit')
  auditPlayer(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AuditActionDto,
  ) {
    return this.adminService.auditPlayer(user.id, id, dto);
  }

  @Post('teams/:id/audit')
  auditTeam(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AuditActionDto,
  ) {
    return this.adminService.auditTeam(user.id, id, dto);
  }

  @Post('files/restore')
  restoreFiles(@Query('fileRecordId') fileRecordId?: string) {
    const id = fileRecordId ? parseInt(fileRecordId, 10) : undefined;
    return this.adminService.restoreFiles(id);
  }

  @Get('dashboard/stats')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('users')
  getUsers(@Query() dto: UserFilterDto) {
    return this.adminService.getUsers(dto);
  }

  @Get('users/:id')
  getUserDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getUserDetail(id);
  }

  @Put('users/:id')
  editUser(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EditUserDto,
  ) {
    return this.adminService.editUser(user.id, id, dto);
  }

  @Put('users/:id/verifications/:role')
  setRoleVerification(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Param('role') role: string,
    @Body() dto: SetRoleVerificationDto,
  ) {
    return this.adminService.setRoleVerification(user.id, id, role, dto.isVerified);
  }

  @Post('users/:id/roles')
  grantRole(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { role: string },
  ) {
    return this.adminService.grantRole(user.id, id, body.role);
  }

  @Delete('users/:id/roles/:role')
  revokeRole(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Param('role') role: string,
  ) {
    return this.adminService.revokeRole(user.id, id, role);
  }

  @Get('files')
  getFiles(@Query() dto: AdminFilterDto) {
    return this.adminService.getFiles(dto);
  }

  @Get('audit-logs')
  getAuditLogs(@Query() dto: AdminFilterDto) {
    return this.adminService.getAuditLogs(dto);
  }

  @Post('matches')
  createMatch(@Body() data: any) {
    return this.adminService.createMatch(data);
  }

  @Put('matches/:id')
  editMatch(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() data: any,
  ) {
    return this.adminService.editMatch(user.id, id, data);
  }

  @Delete('matches/:id')
  deleteMatch(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adminService.deleteMatch(user.id, id);
  }

  @Get('jobs')
  getJobs(@Query() dto: AdminFilterDto) {
    return this.adminService.getJobs(dto);
  }

  @Get('applications')
  getApplications(@Query() dto: AdminFilterDto) {
    return this.adminService.getApplications(dto);
  }

  @Get('jobs/:id')
  getJobDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getJobDetail(id);
  }

  @Post('jobs')
  createJob(@Body() data: any) {
    return this.adminService.createJob(data);
  }

  @Put('jobs/:id')
  editJob(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() data: any,
  ) {
    return this.adminService.editJob(user.id, id, data);
  }

  @Delete('jobs/:id')
  deleteJob(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adminService.deleteJob(user.id, id);
  }

  @Post('jobs/:id/audit')
  auditJob(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AuditActionDto,
  ) {
    return this.adminService.auditJob(user.id, id, dto);
  }

  @Get('ad-banners')
  getAdBanners() { return this.adminService.getAdBanners(); }

  @Get('ad-banners/:id')
  getAdBannerDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.getAdBannerDetail(id);
  }

  @Post('ad-banners')
  createAdBanner(@CurrentUser() user: { id: number }, @Body() data: any) {
    return this.adminService.createAdBanner(user.id, data);
  }

  @Put('ad-banners/:id')
  editAdBanner(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() data: any,
  ) {
    return this.adminService.editAdBanner(user.id, id, data);
  }

  @Delete('ad-banners/:id')
  deleteAdBanner(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteAdBanner(user.id, id);
  }

  @Post('dict/:type')
  createDictEntry(
    @Param('type') type: string,
    @Body() data: any,
  ) {
    return this.adminService.createDictEntry(type, data);
  }

  @Put('dict/:type/:id')
  editDictEntry(
    @Param('type') type: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() data: any,
  ) {
    return this.adminService.editDictEntry(type, id, data);
  }

  @Delete('dict/:type/:id')
  deleteDictEntry(
    @Param('type') type: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adminService.deleteDictEntry(type, id);
  }

  @Get('custom-competitions')
  listCustomCompetitions() {
    return this.adminService.listCustomCompetitions();
  }

  @Put('custom-competitions')
  editCustomCompetition(
    @CurrentUser() user: { id: number },
    @Body() dto: EditCustomCompetitionDto,
  ) {
    return this.adminService.editCustomCompetition(user.id, dto);
  }

  @Post('custom-competitions/merge')
  mergeCustomCompetition(
    @CurrentUser() user: { id: number },
    @Body() dto: MergeCustomCompetitionDto,
  ) {
    return this.adminService.mergeCustomCompetition(user.id, dto);
  }

  @Post('custom-competitions/promote')
  promoteCustomCompetition(
    @CurrentUser() user: { id: number },
    @Body() dto: PromoteCustomCompetitionDto,
  ) {
    return this.adminService.promoteCustomCompetition(user.id, dto);
  }
}
