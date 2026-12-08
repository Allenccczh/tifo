import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Empty } from '@nutui/nutui-react-taro'
import { getMyApplications, withdrawApplication } from '@/services/application.service'
import { useListPageLoad } from '@/hooks/useListPageLoad'
import { confirmAndExecute } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import StatusBadge from '@/components/status-badge/StatusBadge'
import type { Application } from '@/types'
import './applications.scss'

export default function ApplicationsPage() {
  const { items, setItems, loaded } = useListPageLoad<Application>(getMyApplications)

  const handleRowTap = (app: Application) => {
    if (app.conversationId) {
      Taro.navigateTo({
        url: `/pages/chat/room/room?conversationID=${encodeURIComponent(app.conversationId)}`,
      })
    }
  }

  const handleWithdraw = async (app: Application, e: any) => {
    e.stopPropagation()
    await confirmAndExecute(
      {
        title: '撤回投递',
        content: '撤回后球队将不再看到这条投递，确定撤回吗？',
        confirmText: '撤回',
        confirmColor: '#e54d42',
      },
      async () => {
        try {
          await withdrawApplication(app.id)
          setItems((prev) => prev.filter((a) => a.id !== app.id))
          Taro.showToast({ title: '已撤回', icon: 'success' })
        } catch (err) {
          Taro.showToast({ title: getErrorMessage(err, '撤回失败'), icon: 'none' })
        }
      },
    )
  }

  if (!loaded) return <View className='applications__loading'>加载中…</View>

  if (items.length === 0) {
    return (
      <View className='applications'>
        <Empty title='还没有投递记录' description='去职位页找一份合适的机会' />
      </View>
    )
  }

  return (
    <View className='applications'>
      {items.map((app) => (
        <View key={app.id} className='applications__row' onClick={() => handleRowTap(app)}>
          <View className='applications__main'>
            <View className='applications__title-row'>
              <Text className='applications__title'>
                {app.job?.title ?? `直投 · ${app.agent?.name || app.team?.teamName || '-'}`}
              </Text>
              <StatusBadge state={app.status} />
            </View>
            {app.job && (
              <Text className='applications__subtitle'>{app.agent?.name || app.team?.teamName}</Text>
            )}
            {app.status === 'rejected' && app.decisionReason && (
              <Text className='applications__reason'>拒绝理由：{app.decisionReason}</Text>
            )}
          </View>
          <View className='applications__meta'>
            <Text className='applications__time'>{app.createdAt.slice(0, 10)}</Text>
            <Text className='applications__type'>
              {app.resumeType === 'profile_link' ? '完整档案' : '状态图'}
            </Text>
            {app.status === 'pending' && (
              <Text className='applications__withdraw' onClick={(e) => handleWithdraw(app, e)}>
                撤回
              </Text>
            )}
          </View>
        </View>
      ))}
    </View>
  )
}
