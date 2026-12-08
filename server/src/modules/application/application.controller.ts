import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put,
} from '@nestjs/common';
import { ApplicationService } from './application.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateApplicationDto } from './dto/create-application.dto';
import { DecideApplicationDto } from './dto/decide-application.dto';
import type { Role } from '../../common/roles';

@Controller('applications')
export class ApplicationController {
  constructor(private readonly service: ApplicationService) {}

  @Post()
  create(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Body() dto: CreateApplicationDto,
  ) {
    return this.service.create(user.id, dto, user.activeRole);
  }

  @Get('mine')
  listMine(@CurrentUser() user: { id: number }) {
    return this.service.listMine(user.id);
  }

  @Get('mine/unread-count')
  unreadCount(@CurrentUser() user: { id: number }) {
    return this.service.unreadCount(user.id);
  }

  @Get('by-job/:jobId')
  listByJob(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Param('jobId', ParseIntPipe) jobId: number,
  ) {
    return this.service.listByJob(user.id, jobId, user.activeRole);
  }

  @Put(':id/decide')
  decide(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DecideApplicationDto,
  ) {
    return this.service.decide(user.id, id, dto, user.activeRole);
  }

  @Delete(':id')
  withdraw(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.withdraw(user.id, id);
  }
}
