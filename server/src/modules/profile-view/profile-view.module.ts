import { Module } from '@nestjs/common';
import { ProfileViewController } from './profile-view.controller';
import { ProfileViewService } from './profile-view.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ProfileViewController],
  providers: [ProfileViewService],
  exports: [ProfileViewService],
})
export class ProfileViewModule {}
