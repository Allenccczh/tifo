import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Empty, Switch } from '@nutui/nutui-react-taro'
import {
  getMyViews,
  clearMyViews,
  getViewSettings,
  updateViewSettings,
} from '@/services/profile-view.service'
import { useGuestGuard } from '@/utils/guestGuard'
import type { ProfileViewsResponse, ProfileViewRow } from '@/types'
import './views.scss'

type Bucket = { label: string; rows: ProfileViewRow[] }

function bucketize(items: ProfileViewRow[]): Bucket[] {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const dayMs = 24 * 3600 * 1000
  // Monday as the first day of the week.
  const startOfWeek = startOfToday - ((now.getDay() + 6) % 7) * dayMs
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime()

  const groups: Record<string, ProfileViewRow[]> = { today: [], week: [], month: [], earlier: [] }
  for (const row of items) {
    const t = new Date(row.viewedAt).getTime()
    if (t >= startOfToday) groups.today.push(row)
    else if (t >= startOfWeek) groups.week.push(row)
    else if (t >= startOfMonth) groups.month.push(row)
    else groups.earlier.push(row)
  }
  return [
    { label: '今天', rows: groups.today },
    { label: '本周', rows: groups.week },
    { label: '本月', rows: groups.month },
    { label: '更早', rows: groups.earlier },
  ].filter((b) => b.rows.length > 0)
}

export default function ViewsPage() {
  const [data, setData] = useState<ProfileViewsResponse | null>(null)
  const [incognito, setIncognito] = useState(false)
  const { checkGuest } = useGuestGuard()

  useLoad(async () => {
    if (await checkGuest()) return
    const [res, settings] = await Promise.all([getMyViews(), getViewSettings()])
    setData(res)
    setIncognito(settings.incognitoView)
  })

  const handleRowTap = (row: ProfileViewRow) => {
    if (row.team) {
      Taro.navigateTo({ url: `/pages/home/team-detail/detail?id=${row.team.id}` })
    } else if (row.player) {
      Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${row.player.id}` })
    }
  }

  const handleToggleIncognito = async (value: boolean) => {
    const prev = incognito
    setIncognito(value)
    try {
      await updateViewSettings(value)
      Taro.showToast({ title: value ? '已开启隐身访问' : '已关闭隐身访问', icon: 'success' })
    } catch {
      setIncognito(prev)
      Taro.showToast({ title: '设置失败', icon: 'none' })
    }
  }

  const handleClear = () => {
    Taro.showModal({
      title: '清空访问记录',
      content: '清空后将无法恢复，确定继续吗？',
      success: async (res) => {
        if (!res.confirm) return
        try {
          await clearMyViews()
          setData((d) => (d ? { ...d, items: [], total: 0 } : d))
          Taro.showToast({ title: '已清空', icon: 'success' })
        } catch {
          Taro.showToast({ title: '清空失败', icon: 'none' })
        }
      },
    })
  }

  if (!data) return <View className='views__loading'>加载中…</View>

  const buckets = bucketize(data.items)

  return (
    <View className='views'>
      <View className='views__settings'>
        <View className='views__setting-text'>
          <Text className='views__setting-title'>隐身访问</Text>
          <Text className='views__setting-hint'>开启后你浏览他人主页不会被记录</Text>
        </View>
        <Switch checked={incognito} onChange={handleToggleIncognito} />
      </View>

      {data.total === 0 ? (
        <Empty title={data.target === 'team' ? '暂无球员访问' : '暂无球队访问'} />
      ) : (
        <>
          <View className='views__toolbar'>
            <Text className='views__count'>近30天 {data.total} 位访客</Text>
            <Text className='views__clear' onClick={handleClear}>清空</Text>
          </View>
          {buckets.map((bucket) => (
            <View key={bucket.label} className='views__group'>
              <Text className='views__group-label'>{bucket.label}</Text>
              {bucket.rows.map((row, i) => (
                <View key={i} className='views__row' onClick={() => handleRowTap(row)}>
                  <View className='views__main'>
                    <Text className='views__title'>
                      {row.team?.teamName ?? row.player?.realName ?? '-'}
                    </Text>
                    <Text className='views__hint'>
                      {data.target === 'player' ? '查看了你的档案' : '查看了你的球队'}
                    </Text>
                  </View>
                  <Text className='views__time'>{row.viewedAt.slice(0, 10)}</Text>
                </View>
              ))}
            </View>
          ))}
        </>
      )}
    </View>
  )
}

