export type ChatMessageType = 'text' | 'resume_link' | 'status_image'
export type ChatRole = 'player' | 'team' | 'agent'

export interface ChatMessage {
  id: number
  conversationId: string
  senderId: number
  recipientId: number
  senderRole: ChatRole | null
  recipientRole: ChatRole | null
  type: ChatMessageType
  content: string // plain text for `text`, JSON string for resume/status
  readAt: number | null // epoch ms
  createdAt: number // epoch ms
}

export interface ChatReadReceipt {
  conversationId: string
  readerId: number
  readerRole?: ChatRole
  lastReadMessageId: number
  readAt: number // epoch ms
}

export interface ChatCounterpart {
  id: number
  role?: ChatRole | null
  nickname: string
  avatarUrl: string
  isVerified: boolean
  userType: number // derived from the conversation's fixed role; 0 for legacy
  playerId: number | null // PlayerProfile.id, for opening the player detail page
  agentId?: number | null
  teamId: number | null // TeamProfile.id, for opening the team detail page
}

export interface ChatConversation {
  conversationId: string
  counterpart: ChatCounterpart
  lastMessage: ChatMessage
  unreadCount: number
  isLegacy?: boolean
}

export interface ChatMessagesPage {
  conversationId: string
  selfRole: ChatRole | null
  isLegacy: boolean
  messages: ChatMessage[]
  hasMore: boolean
  counterpart: ChatCounterpart
}

export interface SendMessagePayload {
  targetId: number
  targetRole: ChatRole
  submissionId?: string
  type: ChatMessageType
  content: string
}
