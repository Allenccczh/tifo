import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CompetitionSuggestionService } from './competition-suggestion.service';
import { SubmitSuggestionDto } from './dto/submit-suggestion.dto';

@Controller('competition-suggestions')
export class CompetitionSuggestionController {
  constructor(private readonly service: CompetitionSuggestionService) {}

  @Post()
  submit(@CurrentUser() user: { id: number }, @Body() dto: SubmitSuggestionDto) {
    return this.service.submit(user.id, dto);
  }

  @Get('mine')
  listMine(@CurrentUser() user: { id: number }) {
    return this.service.listMine(user.id);
  }
}
