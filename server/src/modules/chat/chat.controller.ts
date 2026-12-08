import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import { AGENT_CLIENT_HEADER } from '../../common/roles';
import { ChatService } from './chat.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GetMessagesDto, MarkReadDto, SendMessageDto, GetRoleConversationsDto, GetRoleMessagesDto, SendRoleMessageDto } from './dto/chat.dto';
import type { ChatActor } from './chat-identity';

@Controller('chat')
export class ChatController {
  constructor(private chatService: ChatService) {}

  @Get('v2/conversations')
  getRoleConversations(@CurrentUser() user: ChatActor, @Query() query: GetRoleConversationsDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.chatService.getRoleConversations(user, query.scope, supported === '1');
  }

  @Get('v2/messages')
  getRoleMessages(@CurrentUser() user: ChatActor, @Query() query: GetRoleMessagesDto, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.chatService.getRoleMessages(user, query, supported === '1');
  }

  @Post('v2/messages')
  sendRoleMessage(@CurrentUser() user: ChatActor, @Body() body: SendRoleMessageDto) {
    return this.chatService.sendRoleMessage(user, body.targetId, body.targetRole, body.type, body.content, body.submissionId);
  }

  @Post('v2/read')
  markRoleRead(@CurrentUser() user: ChatActor, @Body() body: MarkReadDto) {
    return this.chatService.markRoleRead(user, body.conversationId);
  }

  @Get('conversations')
  getConversations(@CurrentUser() user: { id: number }) {
    return this.chatService.getConversations(user.id);
  }

  @Get('messages')
  getMessages(
    @CurrentUser() user: { id: number },
    @Query() query: GetMessagesDto,
  ) {
    return this.chatService.getMessages(
      user.id,
      query.conversationId,
      query.before,
      query.limit ?? 20,
    );
  }

  @Post('messages')
  sendMessage(
    @CurrentUser() user: { id: number },
    @Body() body: SendMessageDto,
  ) {
    return this.chatService.sendMessage(
      user.id,
      body.targetId,
      body.type,
      body.content,
    );
  }

  @Post('read')
  markRead(@CurrentUser() user: { id: number }, @Body() body: MarkReadDto) {
    return this.chatService.markRead(user.id, body.conversationId);
  }
}
