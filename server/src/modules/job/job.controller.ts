import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AGENT_CLIENT_HEADER, type Role } from '../../common/roles';
import { JobService } from './job.service';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JobFilterDto } from './dto/job-filter.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';

@Controller('jobs')
export class JobController {
  constructor(private readonly jobService: JobService) {}

  @Public()
  @Get()
  @Header('Vary', 'Origin, X-TiFo-Agent')
  findAll(@Query() filterDto: JobFilterDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.jobService.findAll(filterDto, supported === '1');
  }

  @Public()
  @Post('search')
  @HttpCode(200)
  @Header('Vary', 'Origin, X-TiFo-Agent')
  search(@Body() filterDto: JobFilterDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.findAll(filterDto, supported);
  }

  @Get('mine/list')
  listMine(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Query('teamId') teamId?: string,
  ) {
    if (user.activeRole === 'agent') return this.jobService.listByAgent(user.id);
    return this.jobService.listByTeam(user.id, teamId ? Number(teamId) : undefined);
  }

  @Get('mine/:id')
  findMine(@CurrentUser() user: { id: number; activeRole?: Role | null }, @Param('id', ParseIntPipe) id: number) {
    return this.jobService.findMine(user.id, id, user.activeRole);
  }

  @Public()
  @Get(':id')
  @Header('Vary', 'Origin, X-TiFo-Agent')
  findOne(@Param('id', ParseIntPipe) id: number, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.jobService.findOne(id, false, supported === '1');
  }

  @Post()
  create(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Body() dto: CreateJobDto,
  ) {
    return this.jobService.create(user.id, dto, user.activeRole);
  }

  @Put(':id')
  update(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobService.update(user.id, id, dto, user.activeRole);
  }

  @Post(':id/close')
  close(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.jobService.close(user.id, id, user.activeRole);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: { id: number; activeRole?: Role | null },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.jobService.remove(user.id, id, user.activeRole);
  }
}
