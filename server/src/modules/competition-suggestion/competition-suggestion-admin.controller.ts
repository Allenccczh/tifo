import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CompetitionSuggestionService } from './competition-suggestion.service';
import { ListSuggestionDto } from './dto/list-suggestion.dto';
import {
  ApproveSuggestionDto,
  RejectSuggestionDto,
} from './dto/review-suggestion.dto';

@Roles('admin')
@Controller('admin/competition-suggestions')
export class CompetitionSuggestionAdminController {
  constructor(private readonly service: CompetitionSuggestionService) {}

  @Get()
  list(@Query() dto: ListSuggestionDto) {
    return this.service.listForAdmin(dto);
  }

  @Post(':id/approve')
  approve(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveSuggestionDto,
  ) {
    return this.service.approve(user.id, id, dto);
  }

  @Post(':id/reject')
  reject(
    @CurrentUser() user: { id: number },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectSuggestionDto,
  ) {
    return this.service.reject(user.id, id, dto);
  }
}
