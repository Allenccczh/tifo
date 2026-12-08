import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Button, Empty } from '@nutui/nutui-react-taro'
import { getMyInvitations, getMySentRequests, respondInvitation } from '@/services/team-member.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { getErrorMessage } from '@/utils/error'
import StatusBadge, { type OutcomeState } from '@/components/status-badge/StatusBadge'
import type { TeamMember } from '@/types'
import './invitations.scss'

const SENT_STATE: Record<string, OutcomeState> = {
  requested: 'pending',
  active: 'accepted',
  rejected: 'rejected',
}

export default function InvitationsPage() {
  const [invitations, setInvitations] = useState<TeamMember[]>([])
  const [sent, setSent] = useState<TeamMember[]>([])
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()

  const load = async () => {
    const [inv, sentRes] = await Promise.all([getMyInvitations(), getMySentRequests()])
    setInvitations(inv.items)
    setSent(sentRes.items)
    setLoaded(true)
  }

  useLoad(async () => {
    if (await checkGuest()) return
    await load()
  })

  const handleRespond = async (m: TeamMember, action: 'accept' | 'reject') => {
    try {
      await respondInvitation(m.id, action)
      Taro.showToast({ title: action === 'accept' ? '已加入' : '已拒绝', icon: 'success' })
      await load()
    } catch (err) {
      Taro.showToast({ title: getErrorMessage(err, '操作失败'), icon: 'none' })
    }
  }

  if (!loaded) return <View className='invitations__loading'>加载中…</View>

  if (invitations.length === 0 && sent.length === 0) {
    return <View className='invitations'><Empty title='暂无球队消息' /></View>
  }

  return (
    <View className='invitations'>
      {invitations.length > 0 && (
        <View className='invitations__section'>
          <Text className='invitations__section-title'>球队邀请</Text>
          {invitations.map((m) => (
            <View key={`inv-${m.id}`} className='invitations__row'>
              <View className='invitations__main'>
                <Text className='invitations__title'>{m.team?.teamName}</Text>
                <Text className='invitations__hint'>邀请你加入球队</Text>
              </View>
              <View className='invitations__actions'>
                <Button size='small' type='primary' onClick={() => handleRespond(m, 'accept')}>接受</Button>
                <Button size='small' onClick={() => handleRespond(m, 'reject')}>拒绝</Button>
              </View>
            </View>
          ))}
        </View>
      )}

      {sent.length > 0 && (
        <View className='invitations__section'>
          <Text className='invitations__section-title'>我的入队申请</Text>
          {sent.map((m) => (
            <View key={`sent-${m.id}`} className='invitations__row'>
              <View className='invitations__main'>
                <Text className='invitations__title'>{m.team?.teamName}</Text>
                <Text className='invitations__hint'>
                  {m.status === 'rejected' ? '球队未通过你的入队申请' : m.status === 'active' ? '你已加入球队' : '等待球队审核'}
                </Text>
              </View>
              <StatusBadge state={SENT_STATE[m.status] ?? 'pending'} />
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
