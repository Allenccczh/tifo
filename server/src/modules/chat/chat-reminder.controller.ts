import { Body, Controller, Delete, Get, Headers, Post, Query } from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { AGENT_CLIENT_HEADER } from '../../common/roles';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ChatReminderService } from './chat-reminder.service';

const clientId = /^[a-z0-9-]{16,64}$/;

class ReminderPresenceDto {
  @Matches(clientId)
  deviceId: string;

  @IsInt()
  @Min(1)
  @Max(4294967295)
  sequence: number;

  @IsBoolean()
  foreground: boolean;
}

class ReminderDecisionDto {
  @Matches(clientId)
  attemptId: string;

  @IsIn(['accept', 'reject'])
  decision: 'accept' | 'reject';

  @IsOptional()
  @IsBoolean()
  remembered?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  code?: string;
}

@Controller('chat/reminder')
export class ChatReminderController {
  constructor(private readonly reminders: ChatReminderService) {}

  @Get()
  status(@CurrentUser() user: { id: number }) {
    return this.reminders.status(user.id);
  }

  @Post('presence')
  async presence(
    @CurrentUser() user: { id: number }, @Body() body: ReminderPresenceDto, @Query('renewable') renewable?: string,
  ) {
    await this.reminders.reportPresence(user.id, body, renewable === '1');
    return null;
  }

  @Post('decision')
  decision(@CurrentUser() user: { id: number }, @Body() body: ReminderDecisionDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.reminders.recordDecision(user.id, body, supported === '1');
  }

  @Delete()
  async cancel(@CurrentUser() user: { id: number }) {
    await this.reminders.cancel(user.id);
    return this.reminders.status(user.id);
  }
}
