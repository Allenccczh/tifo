import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { ConversationStateService } from './conversation-state.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { jwtModuleOptions } from '../../config/secrets.config';
import { AuthModule } from '../auth/auth.module';
import { WechatModule } from '../../common/wechat/wechat.module';
import { ChatReminderController } from './chat-reminder.controller';
import { ChatReminderService } from './chat-reminder.service';

@Module({
  imports: [PrismaModule, AuthModule, WechatModule, JwtModule.registerAsync(jwtModuleOptions)],
  controllers: [ChatController, ChatReminderController],
  providers: [ChatService, ChatGateway, ConversationStateService, ChatReminderService],
  exports: [ChatService, ConversationStateService],
})
export class ChatModule {}
