import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { previewImage } from '@/utils/preview'
import ChatMessageRow, { type ChatMessageRowProps } from '@/components/chat-message-row/chat-message-row'
import './resume-message-card.scss'

export type ResumePayload = (
  | { type: 'resume_link' | 'status_image'; playerId: number; teamId?: never; jobId?: number }
  | { type: 'status_image'; teamId: number; playerId?: never; jobId?: never }
) & { statusImageUrl?: string; templateId?: number }

type Props = Omit<ChatMessageRowProps, 'children'> & {
  payload: ResumePayload
}

export default function ResumeMessageCard({ payload, isSelf, senderAvatar, senderName, senderVerified, senderRole }: Props) {
  const handleTap = () => {
    if (payload.type === 'status_image' && payload.statusImageUrl) {
      previewImage(payload.statusImageUrl)
    } else if (payload.type === 'status_image') {
      Taro.navigateTo({ url: `/pages/common/card/preview/preview?${payload.teamId ? `teamId=${payload.teamId}` : `playerId=${payload.playerId}`}${payload.templateId ? `&templateId=${payload.templateId}` : ''}` })
    } else {
      Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${payload.playerId}` })
    }
  }

  const card = (
    <View className='resume-card' onClick={handleTap}>
      {payload.type === 'resume_link' ? (
        <>
          <View className='resume-card__badge'>简历</View>
          <Text className='resume-card__title'>查看完整档案</Text>
          <Text className='resume-card__hint'>点击查看球员详细信息</Text>
        </>
      ) : (
        <>
          <View className='resume-card__badge'>状态图</View>
          {payload.statusImageUrl ? (
            <Image className='resume-card__image' src={payload.statusImageUrl} mode='widthFix' />
          ) : (
            <>
              <Text className='resume-card__title'>查看{payload.teamId ? '球队' : '球员'}状态</Text>
              <Text className='resume-card__hint'>点击查看{payload.teamId ? '球队' : '球员'}状态图</Text>
            </>
          )}
        </>
      )}
    </View>
  )

  return (
    <ChatMessageRow isSelf={isSelf} senderAvatar={senderAvatar} senderName={senderName} senderVerified={senderVerified} senderRole={senderRole}>
      {card}
    </ChatMessageRow>
  )
}
