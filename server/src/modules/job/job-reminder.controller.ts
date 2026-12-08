import { Body, Controller, Delete, Get, Headers, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { AGENT_CLIENT_HEADER } from '../../common/roles';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JobReminderDecisionDto, JobReminderFiltersDto } from './dto/job-reminder.dto';
import { JobReminderService } from './job-reminder.service';
import { JobService } from './job.service';

@Controller('job-reminder')
export class JobReminderController {
  constructor(private readonly reminders: JobReminderService, private readonly jobs: JobService) {}

  @Get()
  status(@CurrentUser() user: { id: number }) {
    return this.reminders.status(user.id);
  }

  @Post('decision')
  decision(@CurrentUser() user: { id: number }, @Body() input: JobReminderDecisionDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.reminders.recordDecision(user.id, input, supported === '1');
  }

  @Put('filters')
  filters(@CurrentUser() user: { id: number }, @Body() filters: JobReminderFiltersDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.reminders.updateFilters(user.id, filters, supported === '1');
  }

  @Delete()
  cancel(@CurrentUser() user: { id: number }) {
    return this.reminders.cancel(user.id);
  }

  @Get('jobs/:id')
  detail(@Param('id', ParseIntPipe) id: number, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.jobs.findOne(id, true, supported === '1');
  }
}
