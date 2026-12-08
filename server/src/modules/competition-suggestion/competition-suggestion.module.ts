import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { CompetitionSuggestionController } from './competition-suggestion.controller';
import { CompetitionSuggestionAdminController } from './competition-suggestion-admin.controller';
import { CompetitionSuggestionService } from './competition-suggestion.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    CompetitionSuggestionController,
    CompetitionSuggestionAdminController,
  ],
  providers: [CompetitionSuggestionService],
})
export class CompetitionSuggestionModule {}
