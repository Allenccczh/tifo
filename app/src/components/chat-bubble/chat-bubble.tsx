import { View, Text } from '@tarojs/components'
import { formatTime } from '@/utils/dateTime'
import ChatMessageRow, { type ChatMessageRowProps } from '@/components/chat-message-row/chat-message-row'
import './chat-bubble.scss'

type ChatBubbleProps = Omit<ChatMessageRowProps, 'children'> & {
  content: string
  isSelf: boolean
  timestamp: number        // Unix milliseconds
}

function ChatBubble({ content, isSelf, timestamp, senderAvatar, senderName, senderVerified, senderRole }: ChatBubbleProps) {
  const side = isSelf ? 'self' : 'other'
  return (
    <View className={`chat-bubble chat-bubble--${side}`}>
      <ChatMessageRow isSelf={isSelf} senderAvatar={senderAvatar} senderName={senderName} senderVerified={senderVerified} senderRole={senderRole}>
        <View className={`chat-bubble__content chat-bubble__content--${side}`}>
          <Text>{content}</Text>
        </View>
      </ChatMessageRow>
      <Text className={`chat-bubble__time chat-bubble__time--${side}`}>{formatTime(timestamp)}</Text>
    </View>
  )
}

export default ChatBubble
