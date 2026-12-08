import { Body, Controller, Delete, Get, Post, Put } from '@nestjs/common';
import { ProfileViewService } from './profile-view.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RecordViewDto } from './dto/record-view.dto';
import { UpdateViewSettingsDto } from './dto/update-view-settings.dto';
import type { Role } from '../../common/roles';

@Controller('profile-views')
export class ProfileViewController {
  constructor(private readonly service: ProfileViewService) {}

  @Post()
  record(@CurrentUser() user: { id: number; activeRole: Role | null }, @Body() dto: RecordViewDto) {
    return this.service.record(user.id, dto, user.activeRole);
  }

  @Get('mine')
  listMine(@CurrentUser() user: { id: number; activeRole: Role | null }) {
    return this.service.listMine(user.id, user.activeRole);
  }

  @Delete('mine')
  clearMine(@CurrentUser() user: { id: number; activeRole: Role | null }) {
    return this.service.clearMine(user.id, user.activeRole);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: { id: number; activeRole: Role | null }) {
    return this.service.unreadCount(user.id, user.activeRole);
  }

  @Get('settings')
  getSettings(@CurrentUser() user: { id: number }) {
    return this.service.getSettings(user.id);
  }

  @Put('settings')
  updateSettings(@CurrentUser() user: { id: number }, @Body() dto: UpdateViewSettingsDto) {
    return this.service.updateSettings(user.id, dto.incognito);
  }
}

