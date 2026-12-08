import { Controller, Get, Post, Param, ParseIntPipe } from '@nestjs/common';
import { AdBannerService } from './ad-banner.service';
import { Public } from '../../common/decorators/public.decorator';

@Controller('ad-banners')
export class AdBannerController {
  constructor(private readonly service: AdBannerService) {}

  @Public()
  @Get()
  listActive() {
    return this.service.listActive();
  }

  @Public()
  @Post(':id/click')
  recordClick(@Param('id', ParseIntPipe) id: number) {
    return this.service.recordClick(id);
  }
}
