import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { ConversationStateService } from './conversation-state.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { jwtModuleOptions } from '../../config/secrets.config';

@Module({
  imports: [PrismaModule, JwtModule.registerAsync(jwtModuleOptions)],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway, ConversationStateService],
  exports: [ChatService, ConversationStateService],
})
export class ChatModule {}
