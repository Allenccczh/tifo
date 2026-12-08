import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { DiscoveryQueryDto } from './dto/discovery-query.dto';
import { TeamService } from './team.service';

@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly teams: TeamService) {}

  @Public()
  @Get('teams-agents')
  list(@Query() query: DiscoveryQueryDto) {
    return this.teams.findDiscovery(query);
  }

  @Public()
  @Post('teams-agents/search')
  @HttpCode(200)
  search(@Body() query: DiscoveryQueryDto) {
    return this.list(query);
  }
}
