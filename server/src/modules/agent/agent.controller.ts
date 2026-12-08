import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AgentQueryDto, SubmitAgentDto } from './agent.dto';
import { AgentService } from './agent.service';

@Controller('agents')
export class AgentController {
  constructor(private readonly agents: AgentService) {}

  @Public()
  @Get()
  list(@Query() query: AgentQueryDto) { return this.agents.list(query); }

  @Get('me')
  own(@CurrentUser() user: { id: number }) { return this.agents.own(user.id); }

  @Post('me/submit')
  submit(@CurrentUser() user: { id: number }, @Body() dto: SubmitAgentDto) {
    return this.agents.submit(user.id, dto);
  }

  @Post('me/cancel-review')
  cancel(@CurrentUser() user: { id: number }) { return this.agents.cancel(user.id); }

  @Public()
  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) { return this.agents.detail(id); }
}
