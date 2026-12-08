import { useState, useCallback, useRef, useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { View, ScrollView, Text } from '@tarojs/components'
import Taro, { useDidHide, useDidShow, useLoad } from '@tarojs/taro'
import { Avatar, Button, TextArea } from '@nutui/nutui-react-taro'
import ChatBubble from '@/components/chat-bubble/chat-bubble'
import ResumeSendSheet from '@/components/resume-send-sheet/resume-send-sheet'
import ResumeMessageCard from '@/components/resume-message-card/resume-message-card'
import { getMessages, sendMessage, markRead } from '@/services/chat.service'
import { chatSocket } from '@/utils/chat-socket'
import { getMyAgent } from '@/services/agent.service'
import { getMyTeam } from '@/services/team.service'
import { getMyPlayer } from '@/services/player.service'
import { createApplication } from '@/services/application.service'
import { useAuthStore, authStore } from '@/stores/auth'
import { getAuthSessionEpoch, onAuthSessionChange } from '@/stores/auth-session'
import { useGuestGuard } from '@/utils/guestGuard'
import { getDateLabel } from '@/utils/dateTime'
import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'
import { resolveFileUrl } from '@/utils/request'
import { getErrorMessage } from '@/utils/error'
import { counterpartDetailUrl, counterpartKind, openCounterpartDetail } from '@/pages/chat/counterpart'
import CounterpartTypeTag from '@/pages/chat/counterpart-tag'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import {
  needsDateSeparator,
  parseResumePayload,
  mergeMessages,
  getLastSelfMessageId,
} from './conversation'
import { UserType, USER_TYPE_TO_ROLE } from '@/types'
import type { ChatRole, ChatMessage, ChatCounterpart, ChatReadReceipt, PlayerProfile, TeamProfile } from '@/types'
import './room.scss'

export default function ChatRoomPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputText, setInputText] = useState('')
  const [conversationId, setConversationId] = useState('')
  const [counterpart, setCounterpart] = useState<ChatCounterpart | null>(null)
  const [selfRole, setSelfRole] = useState<ChatRole | null>(null)
  const [isLegacy, setIsLegacy] = useState(false)
  const [hasMoreHistory, setHasMoreHistory] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const isLoadingMoreRef = useRef(false)

  const [jobId, setJobId] = useState<number | undefined>(undefined)
  const [resumeSheetVisible, setResumeSheetVisible] = useState(false)
  const [myIdentity, setMyIdentity] = useState<{
    userId: number
    userType: number
    player: PlayerProfile | null
    team: TeamProfile | null
    agentName?: string
  } | null>(null)
  const [identityRefresh, setIdentityRefresh] = useState(0)
  const [targetUserId, setTargetUserId] = useState<number | null>(null)
  const [pendingGate, setPendingGate] = useState(false)
  const [chatError, setChatError] = useState('')
  const [lastReadMessageId, setLastReadMessageId] = useState(0)

  const { myUserId, userType, activeRole, token, isGuest, avatarUrl, nickname } = useAuthStore(
    useShallow((s) => ({
      myUserId: s.userId,
      userType: s.userType,
      activeRole: s.activeRole,
      token: s.token,
      isGuest: s.isGuest,
      avatarUrl: s.avatarUrl,
      nickname: s.nickname,
    })),
  )
  const identity = myIdentity && myIdentity.userId === myUserId && myIdentity.userType === userType ? myIdentity : null
  const myPlayerId = identity?.player?.id ?? null
  const myTeamId = identity?.team?.id ?? null
  const isTeamSender = selfRole === 'team'
  const canAttach = isTeamSender || (selfRole === 'player' && (counterpart?.role !== 'agent' || !!jobId))
  const agentSends = useRef(new Map<string, string>())
  const sendingResume = useRef(false)

  // Ref so the socket subscription always reads the current conversation id.
  const conversationIdRef = useRef('')
  conversationIdRef.current = conversationId

  // Ref mirroring the latest messages so socket callbacks read current state.
  const messagesRef = useRef<ChatMessage[]>([])
  messagesRef.current = messages

  const isVisibleRef = useRef(false)

  const { checkGuest } = useGuestGuard()

  useDidShow(() => {
    isVisibleRef.current = true
    setIdentityRefresh((value) => value + 1)
    if (conversationIdRef.current && !isLegacy) markRead(conversationIdRef.current).catch(() => {})
  })

  useDidHide(() => {
    isVisibleRef.current = false
  })

  const clearRoom = useCallback((message: string) => {
    conversationIdRef.current = ''
    messagesRef.current = []
    setMessages([])
    setConversationId('')
    setSelfRole(null)
    setCounterpart(null)
    setMyIdentity(null)
    setInputText('')
    setResumeSheetVisible(false)
    setHasMoreHistory(false)
    setPendingGate(false)
    setLastReadMessageId(0)
    setTargetUserId(null)
    isLoadingMoreRef.current = false
    setIsLoadingMore(false)
    setChatError(message)
  }, [])

  useEffect(() => {
    const unsubscribe = onAuthSessionChange(() => clearRoom('身份已切换，请返回消息页重新打开会话'))
    return () => { unsubscribe() }
  }, [clearRoom])

  useEffect(() => {
    if (selfRole && selfRole !== activeRole) {
      clearRoom('当前身份无法访问该会话，请切换到对应身份')
    }
  }, [activeRole, selfRole, clearRoom])

  useEffect(() => {
    if (!token || isGuest || myUserId == null || !identityRefresh) return
    let cancelled = false
    const epoch = getAuthSessionEpoch()
    const refreshIdentity = async () => {
      await authStore.getState().refreshAuth()
      if (cancelled || epoch !== getAuthSessionEpoch()) return
      const [player, team, agent] = await Promise.all([
        getMyPlayer().catch(() => null),
        userType === UserType.Team ? getMyTeam().catch(() => null) : Promise.resolve(null),
        userType === UserType.Agent ? getMyAgent().catch(() => null) : null,
      ])
      if (!cancelled && epoch === getAuthSessionEpoch()) setMyIdentity({ userId: myUserId, userType, player, team, agentName: agent?.name })
    }
    void refreshIdentity()
    return () => { cancelled = true }
  }, [myUserId, userType, token, isGuest, identityRefresh])

  useLoad(async (options) => {
    if (await checkGuest()) {
      return
    }

    const { targetId, targetRole, conversationID: convIdRaw, jobId: jobIdRaw } = options
    if (jobIdRaw) setJobId(Number(jobIdRaw))
    setChatError('')

    const epoch = getAuthSessionEpoch()
    const resolvedConvId = convIdRaw ? decodeURIComponent(convIdRaw) : ''
    if (!resolvedConvId && (!targetId || !Number.isInteger(Number(targetId)) || Number(targetId) <= 0 || (targetRole !== 'player' && targetRole !== 'team' && targetRole !== 'agent'))) {
      setChatError('请从球员或球队资料页发起聊天')
      return
    }

    try {
      const page = await getMessages(resolvedConvId || { targetId: Number(targetId), targetRole: targetRole as ChatRole })
      if (epoch !== getAuthSessionEpoch()) return
      setConversationId(page.conversationId)
      setSelfRole(page.selfRole)
      setIsLegacy(page.isLegacy)
      setTargetUserId(page.counterpart.id)
      setMessages((prev) => mergeMessages(prev, page.messages))
      setHasMoreHistory(page.hasMore)
      if (page.counterpart) {
        setCounterpart(page.counterpart)
        if (page.counterpart.nickname) Taro.setNavigationBarTitle({ title: page.counterpart.nickname })
      }
      if (isVisibleRef.current && !page.isLegacy) markRead(page.conversationId).catch(() => {})
    } catch (e) {
      if (epoch !== getAuthSessionEpoch()) return
      const message = getErrorMessage(e, '聊天加载失败，请稍后重试')
      setChatError(message)
      Taro.showToast({ title: message, icon: 'none' })
    }
  })

  // Real-time receive + reconnect recovery.
  useEffect(() => {
    if (!conversationId || isLegacy) return
    const epoch = getAuthSessionEpoch()
    setLastReadMessageId(0)

    const appendIfCurrent = (msg: ChatMessage) => {
      if (epoch !== getAuthSessionEpoch() || msg.conversationId !== conversationIdRef.current) return
      setMessages((prev) => mergeMessages(prev, [msg]))
      if (isVisibleRef.current && msg.recipientId === myUserId) {
        markRead(conversationIdRef.current).catch(() => {})
      }
    }

    const applyReadReceipt = (receipt: ChatReadReceipt) => {
      if (epoch !== getAuthSessionEpoch() || receipt.conversationId !== conversationIdRef.current || receipt.readerId === myUserId) return
      setLastReadMessageId((current) => Math.max(current, receipt.lastReadMessageId))
    }

    const refetchLatest = async () => {
      const convId = conversationIdRef.current
      if (!convId) return
      try {
        const page = await getMessages(convId)
        if (epoch !== getAuthSessionEpoch() || convId !== conversationIdRef.current) return
        if (page.counterpart) setCounterpart(page.counterpart)
        const prev = messagesRef.current
        const localMaxId = prev.reduce((max, m) => (m.id > max ? m.id : max), 0)
        const fetchedMinId = page.messages.length ? page.messages[0].id : Number.POSITIVE_INFINITY
        // If more than one page arrived while offline there is a gap between what
        // we have and the latest page — reset to the latest page and let the user
        // scroll up to reload older history. Otherwise merge in the new messages.
        if (page.messages.length > 0 && fetchedMinId > localMaxId + 1) {
          setMessages(page.messages)
          setHasMoreHistory(page.hasMore)
        } else {
          setMessages(mergeMessages(prev, page.messages))
        }
        if (isVisibleRef.current) markRead(convId).catch(() => {})
      } catch { /* ignore */ }
    }

    const unsubMsg = chatSocket.subscribe(appendIfCurrent)
    const unsubRead = chatSocket.subscribeRead(applyReadReceipt)
    const unsubConnect = chatSocket.onConnect(refetchLatest)
    return () => {
      unsubMsg()
      unsubRead()
      unsubConnect()
    }
  }, [conversationId, myUserId, isLegacy])

  // Reply-gate: disable sending text once I've sent ≥1 text and the counterpart hasn't replied.
  useEffect(() => {
    if (myUserId == null) return
    const mineText = messages.filter((m) => m.senderId === myUserId && m.type === 'text')
    const theirs = messages.filter((m) => m.senderId !== myUserId)
    setPendingGate(mineText.length > 0 && theirs.length === 0)
  }, [messages, myUserId])

  const handleLoadMore = useCallback(async () => {
    if (!hasMoreHistory || isLoadingMoreRef.current || !conversationId || messages.length === 0) return
    isLoadingMoreRef.current = true
    const epoch = getAuthSessionEpoch()
    setIsLoadingMore(true)
    try {
      const oldestId = messages[0].id
      const page = await getMessages(conversationId, oldestId)
      if (epoch !== getAuthSessionEpoch() || conversationId !== conversationIdRef.current) return
      setMessages((prev) => mergeMessages(page.messages, prev))
      setHasMoreHistory(page.hasMore)
    } finally {
      if (epoch === getAuthSessionEpoch() && conversationId === conversationIdRef.current) {
        isLoadingMoreRef.current = false
        setIsLoadingMore(false)
      }
    }
  }, [hasMoreHistory, conversationId, messages])

  const handleSend = useCallback(async () => {
    if (chatError) {
      Taro.showToast({ title: chatError, icon: 'none' })
      return
    }
    if (isLegacy || !counterpart?.role || !inputText.trim() || !conversationId || targetUserId == null) return
    const epoch = getAuthSessionEpoch()
    const content = inputText.trim()
    try {
      const saved = await sendMessage({ targetId: targetUserId, targetRole: counterpart.role, type: 'text', content })
      if (epoch !== getAuthSessionEpoch()) return
      setMessages((prev) => mergeMessages(prev, [saved]))
      setInputText('')
    } catch (err) {
      if (epoch !== getAuthSessionEpoch()) return
      Taro.showToast({ title: getErrorMessage(err, '发送失败'), icon: 'none' })
    }
  }, [inputText, conversationId, targetUserId, chatError, counterpart, isLegacy])

  const handleOpenResumeSheet = useCallback(() => {
    if (isTeamSender ? !myTeamId : !myPlayerId) {
      Taro.showToast({ title: isTeamSender ? '请先完善球队档案' : '请先完善球员档案', icon: 'none' })
      return
    }
    if (chatError) {
      Taro.showToast({ title: chatError, icon: 'none' })
      return
    }
    setResumeSheetVisible(true)
  }, [myPlayerId, myTeamId, isTeamSender, chatError])

  const handleSendResume = useCallback(async (pickedType: 'profile_link' | 'status_image', templateId?: number) => {
    setResumeSheetVisible(false)
    if (isTeamSender ? !myTeamId : !myPlayerId) {
      Taro.showToast({ title: isTeamSender ? '请先完善球队档案' : '请先完善球员档案', icon: 'none' })
      return
    }
    if ((isTeamSender && pickedType !== 'status_image') || !canAttach || sendingResume.current) return
    if (isLegacy || !counterpart?.role || !conversationId || targetUserId == null) {
      Taro.showToast({ title: chatError || '会话不存在', icon: 'none' })
      return
    }

    if (pickedType === 'status_image' && (!Number.isInteger(templateId) || !templateId || templateId <= 0)) return
    const type = pickedType === 'profile_link' ? 'resume_link' : 'status_image'
    const content = JSON.stringify({ ...(isTeamSender ? { teamId: myTeamId } : { playerId: myPlayerId, jobId }), ...(pickedType === 'status_image' ? { templateId } : {}) })
    const epoch = getAuthSessionEpoch()

    const key = `${conversationId}:${type}:${content}`
    const submissionId = counterpart.role === 'agent' ? agentSends.current.get(key) ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}` : undefined
    if (submissionId) agentSends.current.set(key, submissionId)
    sendingResume.current = true
    try {
      const saved = await sendMessage({ targetId: targetUserId, targetRole: counterpart.role, type, content, ...(submissionId && { submissionId }) })
      agentSends.current.delete(key)
      if (epoch !== getAuthSessionEpoch()) return
      setMessages((prev) => mergeMessages(prev, [saved]))
    } catch (err) {
      if (epoch !== getAuthSessionEpoch()) return
      Taro.showToast({ title: getErrorMessage(err, '发送失败'), icon: 'none' })
      return
    } finally {
      sendingResume.current = false
    }

    // Best-effort Application record creation — IM message is the primary record.
    if (selfRole !== 'player' || counterpart.role !== 'team' || counterpart.teamId == null) return
    try {
      await createApplication({
        teamId: counterpart.teamId,
        jobId,
        resumeType: pickedType,
        conversationId,
      })
    } catch {
      // swallow — IM message is primary record
    }
  }, [conversationId, myPlayerId, myTeamId, isTeamSender, jobId, targetUserId, chatError, counterpart, selfRole, isLegacy, canAttach])

  const handlePickResume = (pickedType: 'profile_link' | 'status_image') => {
    setResumeSheetVisible(false)
    if (pickedType === 'profile_link') {
      void handleSendResume(pickedType)
      return
    }
    const epoch = getAuthSessionEpoch()
    const currentConversation = conversationIdRef.current
    void Taro.navigateTo({
      url: '/pages/common/card/select/select?mode=send',
      events: {
        statusCardSelected: ({ templateId }: { templateId: number }) => {
          if (epoch !== getAuthSessionEpoch() || currentConversation !== conversationIdRef.current) return
          void handleSendResume('status_image', templateId)
        },
      },
    })
  }

  const counterpartAvatar = resolveFileUrl(counterpart?.avatarUrl)
  const counterpartName = counterpart?.nickname || ''
  const counterpartRole = counterpartKind(counterpart) ?? undefined
  const selfAvatar = resolveFileUrl((!isLegacy && userType === UserType.Team && identity?.team?.logoUrl) || avatarUrl)
  const selfName = (!isLegacy && (userType === UserType.Team ? identity?.team?.teamName : identity?.agentName || identity?.player?.realName))
    || nickname || `用户${myUserId}`
  const selfVerified = !isLegacy && (userType === UserType.Team
    ? identity?.team?.isVerified === true
    : identity?.player?.isVerified === true)
  const canViewDetail = !!counterpartDetailUrl(counterpart)
  const lastSelfMessageId = getLastSelfMessageId(messages, myUserId)

  return (
    <View className="chat-room">
      {counterpart && (
        <View
          className={`chat-room__header${canViewDetail ? ' chat-room__header--tappable' : ''}`}
          onClick={canViewDetail ? () => openCounterpartDetail(counterpart) : undefined}
        >
          <VerifiedAvatar isVerified={counterpart?.isVerified} role={counterpartRole} size={32}>
            <Avatar
              size="small"
              src={counterpartAvatar}
              background={getAvatarColor(counterpartName)}
            >
              {!counterpartAvatar && getAvatarInitial(counterpartName)}
            </Avatar>
          </VerifiedAvatar>
          <Text className="chat-room__header-name">{counterpartName}</Text>
          <CounterpartTypeTag counterpart={counterpart} />
          {canViewDetail && <Text className="chat-room__header-hint">查看资料 ›</Text>}
        </View>
      )}
      <ScrollView
        scrollY
        className="chat-room__messages"
        scrollIntoView={`msg-${messages.length - 1}`}
        onScrollToUpper={handleLoadMore}
      >
        <View className="chat-room__messages-inner">
          {hasMoreHistory && (
            <View className="chat-room__load-more">
              <Text>{isLoadingMore ? '加载中...' : '上拉加载更多'}</Text>
            </View>
          )}
          {messages.map((msg, idx) => {
            const resumePayload = parseResumePayload(msg)
            const isSelf = msg.senderId === myUserId
            const senderProps = {
              isSelf,
              senderAvatar: isSelf ? selfAvatar : counterpartAvatar,
              senderName: isSelf ? selfName : counterpartName,
              senderVerified: isSelf ? selfVerified : counterpart?.isVerified,
              senderRole: isLegacy ? undefined : isSelf ? USER_TYPE_TO_ROLE[userType] ?? undefined : counterpartRole,
            }
            return (
              <View key={msg.id || idx} id={`msg-${idx}`} className="chat-room__message-item">
                {needsDateSeparator(messages[idx - 1] ?? null, msg) && (
                  <View className="chat-room__date-separator">
                    <Text>{getDateLabel(Math.floor(msg.createdAt / 1000))}</Text>
                  </View>
                )}
                {resumePayload ? (
                  <ResumeMessageCard
                    payload={resumePayload}
                    {...senderProps}
                  />
                ) : (
                  <ChatBubble
                    content={msg.content || '[消息]'}
                    timestamp={msg.createdAt}
                    {...senderProps}
                  />
                )}
                {!isLegacy && msg.id === lastSelfMessageId && (
                  <Text className={`chat-room__receipt${msg.readAt != null || msg.id <= lastReadMessageId ? ' chat-room__receipt--read' : ''}`}>
                    {msg.readAt != null || msg.id <= lastReadMessageId ? '已读' : '未读'}
                  </Text>
                )}
              </View>
            )
          })}
        </View>
      </ScrollView>
      {chatError && (
        <View className="chat-room__error">
          <Text>{chatError}</Text>
        </View>
      )}
      {isLegacy && <View className="chat-room__history-note"><Text>历史记录，仅供查看。请从球员或球队资料页发起新聊天。</Text></View>}
      {!isLegacy && !resumeSheetVisible && (
        <View className="chat-room__input-bar">
          {canAttach && <Button
            size="small"
            onClick={handleOpenResumeSheet}
          >
            +
          </Button>}
          <TextArea
            plain
            className="chat-room__textarea"
            value={inputText}
            placeholder={chatError || (pendingGate ? '等待对方回复后才能继续聊天' : '输入消息')}
            maxLength={256}
            autoSize
            disabled={!!chatError || pendingGate}
            onChange={(value) => setInputText(value)}
          />
          <Button
            type="primary"
            size="small"
            disabled={!!chatError || !inputText.trim() || pendingGate}
            onClick={handleSend}
          >
            发送
          </Button>
        </View>
      )}
      <ResumeSendSheet
        visible={resumeSheetVisible}
        isTeam={isTeamSender}
        onClose={() => setResumeSheetVisible(false)}
        onPick={handlePickResume}
      />
    </View>
  )
}
