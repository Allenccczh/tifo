import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { MatchService } from './match.service';
import { Public } from '../../common/decorators/public.decorator';
import { MatchFilterDto } from './dto/match-filter.dto';

@Controller('matches')
export class MatchController {
  constructor(private readonly matchService: MatchService) {}

  @Public()
  @Get()
  findAll(@Query() filterDto: MatchFilterDto) {
    return this.matchService.findAll(filterDto);
  }

  @Public()
  @Get('by-team-name')
  findByTeamName(@Query('name') name: string) {
    return this.matchService.findByTeamName(name ?? '');
  }

  @Public()
  @Get('by-team/:teamId')
  findByTeamId(@Param('teamId', ParseIntPipe) teamId: number) {
    return this.matchService.findByTeamId(teamId);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.matchService.findOne(id);
  }
}
