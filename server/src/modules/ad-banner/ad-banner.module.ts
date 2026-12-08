import { Module } from '@nestjs/common';
import { AdBannerController } from './ad-banner.controller';
import { AdBannerService } from './ad-banner.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AdBannerController],
  providers: [AdBannerService],
  exports: [AdBannerService],
})
export class AdBannerModule {}
