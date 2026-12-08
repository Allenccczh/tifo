import { useState, useEffect, useCallback, useRef } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, useLoad } from '@tarojs/taro'
import { Avatar, Badge, Button } from '@nutui/nutui-react-taro'
import AppTabbar from '@/components/app-tabbar/app-tabbar'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { getConversations } from '@/services/chat.service'
import { chatSocket } from '@/utils/chat-socket'
import { unreadStore } from '@/stores/unread'
import { getAuthSessionEpoch, onAuthSessionChange } from '@/stores/auth-session'
import { authStore } from '@/stores/auth'
import { useGuestGuard } from '@/utils/guestGuard'
import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'
import { resolveFileUrl } from '@/utils/request'
import { counterpartKind, openCounterpartDetail } from '@/pages/chat/counterpart'
import CounterpartTypeTag from '@/pages/chat/counterpart-tag'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import { formatConvTime } from '@/utils/dateTime'
import { openPendingChatReminder, refreshChatReminder, rememberChatReminder } from '@/utils/chat-reminder'
import type { ChatConversation, ChatMessage } from '@/types'
import './list.scss'

function previewText(msg: ChatMessage): string {
  if (!msg) return ''
  if (msg.type === 'resume_link') return '[简历]'
  if (msg.type === 'status_image') return '[状态图]'
  return msg.content
}

export default function ChatListPage() {
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [isLegacy, setIsLegacy] = useState(false)
  const scopeRef = useRef<'role' | 'legacy'>('role')
  const sequenceRef = useRef(0)
  const { checkGuest } = useGuestGuard()

  useLoad((options) => {
    scopeRef.current = options.scope === 'legacy' ? 'legacy' : 'role'
    setIsLegacy(scopeRef.current === 'legacy')
    Taro.setNavigationBarTitle({ title: scopeRef.current === 'legacy' ? '历史会话' : '消息' })
    if (options.reminder) {
      rememberChatReminder(options)
      Taro.nextTick(openPendingChatReminder)
    }
  })

  const load = useCallback(async () => {
    const epoch = getAuthSessionEpoch()
    const sequence = ++sequenceRef.current
    const scope = scopeRef.current
    try {
      const list = await getConversations(scope)
      if (epoch !== getAuthSessionEpoch() || sequence !== sequenceRef.current || scope !== scopeRef.current) return
      setConversations(list)
      if (scope === 'role') unreadStore.getState().setFromConversations(list, epoch)
    } catch {
      // not logged in / network — keep empty state
    }
  }, [])

  useDidShow(async () => {
    if (await checkGuest()) {
      return
    }
    load()
    if (scopeRef.current === 'role') void refreshChatReminder()
  })

  // Refresh the list in real time when a new message arrives.
  useEffect(() => {
    const unsubSession = onAuthSessionChange(() => {
      sequenceRef.current += 1
      setConversations([])
      if (authStore.getState().token && !authStore.getState().isGuest) void load()
    })
    const unsub = isLegacy ? () => {} : chatSocket.subscribe(() => { load() })
    const unsubConnect = isLegacy ? () => {} : chatSocket.onConnect(() => { load() })
    return () => { unsub(); unsubConnect(); unsubSession() }
  }, [load, isLegacy])

  return (
    <View className="chat-list-page">
      <View className="chat-list-page__header">
        <Text>{isLegacy ? '历史会话（账号）' : '消息'}</Text>
        <Button size="small" fill="none" onClick={() => isLegacy
          ? Taro.navigateBack()
          : Taro.navigateTo({ url: '/pages/chat/list/list?scope=legacy' })}>
          {isLegacy ? '返回消息' : '历史会话'}
        </Button>
      </View>
      {conversations.length === 0
        ? <TifoEmpty description={isLegacy ? '暂无历史会话' : '暂无消息'} />
        : (
          <View className="chat-list">
            {conversations.map((conv) => {
              const name = conv.counterpart?.nickname || '聊天对象'
              const avatarUrl = resolveFileUrl(conv.counterpart?.avatarUrl)
              const unreadCount = conv.unreadCount ?? 0
              const lastTime = conv.lastMessage?.createdAt
              const openDetail = (e: { stopPropagation?: () => void }) => {
                e.stopPropagation?.()
                openCounterpartDetail(conv.counterpart)
              }
              return (
                <View
                  key={conv.conversationId}
                  className="chat-list__item"
                  onClick={() => Taro.navigateTo({
                    url: `/pages/chat/room/room?conversationID=${encodeURIComponent(conv.conversationId)}&targetId=${conv.counterpart?.id ?? ''}`,
                  })}
                >
                  <View className="chat-list__avatar" onClick={isLegacy ? undefined : openDetail}>
                    <VerifiedAvatar isVerified={conv.counterpart?.isVerified} role={counterpartKind(conv.counterpart) ?? undefined} size={40}>
                      <Avatar
                        size="normal"
                        src={avatarUrl}
                        background={getAvatarColor(name)}
                      >
                        {!avatarUrl && getAvatarInitial(name)}
                      </Avatar>
                    </VerifiedAvatar>
                  </View>
                  <View className="chat-list__body">
                    <View className="chat-list__meta">
                      <Text className="chat-list__name" onClick={isLegacy ? undefined : openDetail}>{name}</Text>
                      <View className="chat-list__type"><CounterpartTypeTag counterpart={conv.counterpart} /></View>
                      <Text className="chat-list__time">
                        {lastTime ? formatConvTime(Math.floor(lastTime / 1000)) : ''}
                      </Text>
                    </View>
                    <View className="chat-list__footer">
                      <Text className="chat-list__preview">
                        {conv.lastMessage ? previewText(conv.lastMessage) : ''}
                      </Text>
                      {unreadCount > 0 && (
                        <View className="chat-list__badge">
                          <Badge value={unreadCount > 99 ? '99+' : unreadCount} />
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              )
            })}
          </View>
        )
      }
      {!isLegacy && <AppTabbar current="chat" />}
    </View>
  )
}
