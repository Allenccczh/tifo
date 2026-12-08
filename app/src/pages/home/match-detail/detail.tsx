import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'
import { Button, Cell, CellGroup } from '@nutui/nutui-react-taro'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { getMatchById } from '@/services/match.service'
import { authStore } from '@/stores/auth'
import type { Match } from '@/types'
import { positiveMatchId, rememberMatchReminder } from '@/utils/match-reminder-route'
import './detail.scss'

const statusLabels: Record<string, string> = {
  upcoming: '即将开始', ongoing: '进行中', finished: '已结束', cancelled: '已取消',
}

export default function MatchDetailPage() {
  const [teamId, setTeamId] = useState<number>()
  const [fromTeam, setFromTeam] = useState(false)
  const [match, setMatch] = useState<Match>()
  const [error, setError] = useState('')

  useLoad(async (query) => {
    setTeamId(positiveMatchId(query.teamId))
    setFromTeam(query.fromTeam === '1')
    const id = positiveMatchId(query.id)
    if (!id) { setError('赛事链接无效'); return }
    const { token, isGuest } = authStore.getState()
    if (!token || isGuest) {
      rememberMatchReminder('pages/home/match-detail/detail', query)
      void Taro.reLaunch({ url: '/pages/profile/profile' })
      return
    }
    try {
      setMatch(await getMatchById(id))
    } catch (failure) {
      const status = (failure as { statusCode?: number })?.statusCode
      setError(status === 404 ? '该赛事已下架' : '赛事详情加载失败')
    }
  })

  const back = () => {
    if (fromTeam && Taro.getCurrentPages().length > 1) return Taro.navigateBack()
    return Taro.redirectTo({ url: teamId ? `/pages/home/team-detail/detail?id=${teamId}` : '/pages/home/home' })
  }
  return (
    <View className="match-detail page-container">
      {error ? <TifoEmpty title={error} description="" /> : match ? (
        <>
          <Text className="match-detail__name">{match.competition}</Text>
          <Text>{match.homeTeam} 对 {match.awayTeam}</Text>
          <CellGroup>
            <Cell title="比赛状态" extra={statusLabels[match.status] ?? match.status} />
            <Cell title="开赛时间" extra={`${match.matchDate} ${match.matchTime}（北京时间）`} />
            <Cell title="场地" extra={match.venue || '未填写'} />
          </CellGroup>
        </>
      ) : <Text>加载中…</Text>}
      <Button fill="outline" block onClick={back}>{teamId ? '返回球队详情' : '返回发现'}</Button>
    </View>
  )
}
