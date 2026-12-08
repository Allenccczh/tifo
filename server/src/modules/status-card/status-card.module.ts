import { Module } from '@nestjs/common';
import { StatusCardController } from './status-card.controller';
import { StatusCardService } from './status-card.service';

@Module({
  controllers: [StatusCardController],
  providers: [StatusCardService],
})
export class StatusCardModule {}
