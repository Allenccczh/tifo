import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { CHAT_ROLES, ChatRole } from '../chat-identity';

export const MESSAGE_TYPES = ['text', 'resume_link', 'status_image'] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export class SendMessageDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetId: number;

  @IsIn(MESSAGE_TYPES)
  type: MessageType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content: string;
}

export class GetMessagesDto {
  @IsString()
  @IsNotEmpty()
  conversationId: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}

export class MarkReadDto {
  @IsString()
  @IsNotEmpty()
  conversationId: string;
}

export class SendRoleMessageDto extends SendMessageDto {
  @IsIn(CHAT_ROLES)
  targetRole: ChatRole;

  @IsOptional()
  @Matches(/^[a-z0-9-]{16,64}$/)
  submissionId?: string;
}

export class GetRoleMessagesDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  conversationId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetId?: number;

  @IsOptional()
  @IsIn(CHAT_ROLES)
  targetRole?: ChatRole;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}

export class GetRoleConversationsDto {
  @IsOptional()
  @IsIn(['role', 'legacy'])
  scope?: 'role' | 'legacy';
}
