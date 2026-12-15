import { Module } from '@nestjs/common';
import { NotificationModule } from '../review-notification/notification.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { FileModule } from '../file/file.module';

@Module({
  imports: [FileModule, NotificationModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
