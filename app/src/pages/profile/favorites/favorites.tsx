import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Empty, Button } from '@nutui/nutui-react-taro'
import { getMyFavorites } from '@/services/favorite.service'
import { useListPageLoad } from '@/hooks/useListPageLoad'
import { useInviteToTeam } from '@/hooks/useInviteToTeam'
import type { FavoriteItem, FavoriteTargetType } from '@/types'
import './favorites.scss'

const TARGET_LABEL: Record<FavoriteTargetType, string> = {
  job: '职位',
  player: '球员',
  team: '球队',
}

function targetUrl(item: FavoriteItem) {
  if (item.targetType === 'job') return `/pages/home/job-detail/detail?id=${item.targetId}`
  if (item.targetType === 'player') return `/pages/home/player-detail/detail?id=${item.targetId}`
  return `/pages/home/team-detail/detail?id=${item.targetId}`
}

export default function FavoritesPage() {
  const { items, loaded } = useListPageLoad<FavoriteItem>(getMyFavorites)
  const { canInvite, openInvite, invitePopup } = useInviteToTeam()

  if (!loaded) return <View className='favorites__loading'>加载中…</View>

  if (items.length === 0) {
    return <View className='favorites'><Empty title='还没有收藏' description='收藏职位、球队或球员后会出现在这里' /></View>
  }

  return (
    <View className='favorites'>
      {items.map((item) => (
        <View key={item.id} className='favorites__row' onClick={() => Taro.navigateTo({ url: targetUrl(item) })}>
          <View className='favorites__main'>
            <Text className='favorites__title'>{item.target.title}</Text>
            <Text className='favorites__subtitle'>{item.target.subtitle || '点击查看详情'}</Text>
          </View>
          <View className='favorites__meta'>
            <Text className='favorites__type'>{TARGET_LABEL[item.targetType]}</Text>
            <Text className='favorites__time'>{item.createdAt.slice(0, 10)}</Text>
            {item.targetType === 'player' && canInvite && (
              <Button
                className='favorites__invite'
                type='primary'
                fill='outline'
                size='small'
                onClick={(e) => {
                  e.stopPropagation()
                  openInvite(item.targetId, item.target.title)
                }}
              >
                邀请
              </Button>
            )}
          </View>
        </View>
      ))}
      {invitePopup}
    </View>
  )
}
