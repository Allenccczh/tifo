import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad, useRouter } from '@tarojs/taro'
import { Button, Empty } from '@nutui/nutui-react-taro'
import { decideApplication, getApplicationsByJob } from '@/services/application.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { getErrorMessage } from '@/utils/error'
import StatusBadge from '@/components/status-badge/StatusBadge'
import type { Application } from '@/types'
import './job-applicants.scss'

export default function JobApplicantsPage() {
  const router = useRouter()
  const jobId = Number(router.params.jobId)
  const [items, setItems] = useState<Application[]>([])
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()

  useLoad(async () => {
    if (await checkGuest()) return
    if (!Number.isFinite(jobId) || jobId <= 0) {
      setLoaded(true)
      return
    }
    const { items: applications } = await getApplicationsByJob(jobId)
    setItems(applications)
    setLoaded(true)
  })

  const handleRowTap = (app: Application) => {
    if (app.player?.id) {
      Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${app.player.id}` })
    }
  }

  const handleChat = (app: Application, e: any) => {
    e.stopPropagation?.()
    if (app.conversationId) {
      Taro.navigateTo({
        url: `/pages/chat/room/room?conversationID=${encodeURIComponent(app.conversationId)}`,
      })
    } else if (app.player?.userId) {
      Taro.navigateTo({ url: `/pages/chat/room/room?targetId=${app.player.userId}&targetRole=player` })
    }
  }

  const handleDecide = async (app: Application, action: 'accept' | 'reject', e: any) => {
    e.stopPropagation?.()
    let reason: string | undefined
    if (action === 'reject') {
      const options = {
        title: '拒绝投递',
        editable: true,
        placeholderText: '可填写拒绝理由（选填）',
        confirmText: '确定拒绝',
        confirmColor: '#e54d42',
      }
      const res: {confirm:boolean;content?:string} = await Taro.showModal(options)
      if (!res.confirm) return
      reason = res.content?.trim() || undefined
    } else {
      const res = await Taro.showModal({ title: '通过投递', content: '通过后球员将看到结果，确定吗？' })
      if (!res.confirm) return
    }
    try {
      const updated = await decideApplication(app.id, action, reason)
      setItems((prev) => prev.map((a) => (
        a.id === app.id
          ? { ...a, status: updated.status, decidedAt: updated.decidedAt, decisionReason: updated.decisionReason }
          : a
      )))
      Taro.showToast({ title: action === 'accept' ? '已通过' : '已拒绝', icon: 'success' })
    } catch (err) {
      Taro.showToast({ title: getErrorMessage(err, '操作失败'), icon: 'none' })
    }
  }

  if (!loaded) return <View className='job-applicants__loading'>加载中…</View>

  if (items.length === 0) {
    return (
      <View className='job-applicants'>
        <Empty title='暂无投递' description='还没有球员投递这个招募' />
      </View>
    )
  }

  return (
    <View className='job-applicants'>
      {items.map((app) => (
        <View key={app.id} className='job-applicants__row' onClick={() => handleRowTap(app)}>
          <View className='job-applicants__main'>
            <Text className='job-applicants__name'>{app.player?.realName ?? '球员'}</Text>
            <Text className='job-applicants__type'>
              {app.resumeType === 'profile_link' ? '完整档案' : '状态图'} · {app.createdAt.slice(0, 10)}
            </Text>
            <Text className='job-applicants__view-detail'>查看资料 ›</Text>
          </View>
          <View className='job-applicants__actions'>
            {app.status === 'pending' ? (
              <>
                <Button size='small' type='primary' onClick={(e) => handleDecide(app, 'accept', e)}>通过</Button>
                <Button size='small' onClick={(e) => handleDecide(app, 'reject', e)}>拒绝</Button>
              </>
            ) : (
              <StatusBadge state={app.status} />
            )}
            <View className='job-applicants__action' onClick={(e) => handleChat(app, e)}>
              聊一聊
            </View>
          </View>
        </View>
      ))}
    </View>
  )
}
