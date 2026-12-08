import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { IsIn, IsInt, IsNotEmpty, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TeamMatchReminderService, type MatchReminderDecision } from './team-match-reminder.service';

class TeamSelectionDto {
  @IsInt()
  @Min(1)
  @Max(0xffffffff)
  teamId: number;
}

class TeamMatchDecisionDto extends TeamSelectionDto implements MatchReminderDecision {
  @Matches(/^[\w-]{1,64}$/)
  templateId: string;

  @Matches(/^[a-z0-9-]{16,64}$/)
  attemptId: string;

  @IsIn(['accept', 'reject'])
  decision: 'accept' | 'reject';

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  code: string;
}

@Controller('team-match-reminder')
export class TeamMatchReminderController {
  constructor(private readonly reminders: TeamMatchReminderService) {}

  @Get()
  status(@CurrentUser() user: { id: number }) {
    return this.reminders.status(user.id);
  }

  @Post('decision')
  decision(@CurrentUser() user: { id: number }, @Body() input: TeamMatchDecisionDto) {
    return this.reminders.recordDecision(user.id, input);
  }

  @Put('team')
  team(@CurrentUser() user: { id: number }, @Body() input: TeamSelectionDto) {
    return this.reminders.changeTeam(user.id, input.teamId);
  }

  @Delete('team/:id')
  cancel(@CurrentUser() user: { id: number }, @Param('id', ParseIntPipe) id: number) {
    return this.reminders.cancel(user.id, id);
  }
}
