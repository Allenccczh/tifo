import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { text } from 'express';
import { AuthModule } from '../auth/auth.module';
import { CallbackController, NotificationController } from './notification.controller';
import { OfficialAccount } from './official-account';
import { SettingsService } from './settings.service';
import { FollowersService } from './followers.service';
import { DeliveryService } from './delivery.service';

@Module({
  imports: [AuthModule],
  controllers: [NotificationController, CallbackController],
  providers: [OfficialAccount, FollowersService, SettingsService, DeliveryService],
  exports: [DeliveryService],
})
export class NotificationModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(text({ type: ['text/xml', 'application/xml'], limit: '64kb' })).forRoutes(CallbackController);
  }
}
