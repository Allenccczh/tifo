import type { ReactNode } from 'react'
import { View } from '@tarojs/components'
import { Avatar } from '@nutui/nutui-react-taro'
import type { Role } from '@/types'
import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'
import { previewImage } from '@/utils/preview'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import './chat-message-row.scss'

export type ChatMessageRowProps = {
  children: ReactNode
  isSelf?: boolean
  senderAvatar?: string
  senderName?: string
  senderVerified?: boolean
  senderRole?: Role
}

export default function ChatMessageRow({ children, isSelf, senderAvatar, senderName = '', senderVerified, senderRole }: ChatMessageRowProps) {
  return (
    <View className={`chat-message-row${isSelf ? ' chat-message-row--self' : ''}`}>
      <View className="chat-message-row__avatar" onClick={() => previewImage(senderAvatar)}>
        <VerifiedAvatar isVerified={senderVerified} role={senderRole} size={32}>
          <Avatar size="small" src={senderAvatar || ''} background={getAvatarColor(senderName)}>
            {!senderAvatar && getAvatarInitial(senderName)}
          </Avatar>
        </VerifiedAvatar>
      </View>
      <View className="chat-message-row__body">{children}</View>
    </View>
  )
}
