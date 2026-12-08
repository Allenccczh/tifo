import { Controller, Get } from '@nestjs/common';
import { StatusCardService } from './status-card.service';

@Controller('card-templates')
export class StatusCardController {
  constructor(private statusCardService: StatusCardService) {}

  @Get()
  getTemplates() {
    return this.statusCardService.getTemplates();
  }
}
