import { useEffect, useState, useMemo } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Button, Popup, Tag } from '@nutui/nutui-react-taro'
import { getMatchesByTeamId, getMatchesByTeamName } from '@/services/match.service'
import { deriveMatchStatus, MATCH_STATUS_LABEL, MATCH_STATUS_COLOR, type MatchStatus } from '@/utils/match-status'
import type { Match } from '@/types'
import { useTeamMatchReminder } from './use-team-match-reminder'
import { matchReminderRoute } from '@/utils/match-reminder-route'
import './team-match-status.scss'

interface Props {
  teamId?: number
  teamName?: string
}

const GROUP_ORDER: MatchStatus[] = ['live', 'upcoming', 'finished']

export default function TeamMatchStatus({ teamId, teamName }: Props) {
  const [matches, setMatches] = useState<Match[]>([])
  const [loaded, setLoaded] = useState(false)
  const reminder = useTeamMatchReminder(teamId, teamName)

  useEffect(() => {
    if (!teamId && !teamName) return
    let cancelled = false
    // Prefer teamId (exact FK match). Fall back to name matching only if id not known.
    const fetcher = teamId ? getMatchesByTeamId(teamId) : getMatchesByTeamName(teamName!)
    fetcher
      .then(({ items }) => { if (!cancelled) setMatches(items) })
      .catch(() => { /* no-op */ })
      .finally(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [teamId, teamName])

  const grouped = useMemo(() => {
    const g: Record<MatchStatus, Match[]> = { live: [], upcoming: [], finished: [] }
    for (const m of matches) {
      const s = deriveMatchStatus(m.matchDate)
      g[s].push(m)
    }
    return g
  }, [matches])

  if ((!loaded || matches.length === 0) && !reminder) return null

  return (
    <View className='tms'>
      <View className='tms__header'>
        <Text className='tms__title'>赛事</Text>
        {reminder && <Button type='primary' size='small' disabled={reminder.busy} onClick={reminder.open}>{reminder.label}</Button>}
      </View>
      {loaded && !matches.length && <Text className='tms__empty'>暂无赛程</Text>}
      {GROUP_ORDER.map((status) => (
        grouped[status].length > 0 && (
          <View key={status} className='tms__group'>
            <Tag type={MATCH_STATUS_COLOR[status] as any}>{MATCH_STATUS_LABEL[status]}</Tag>
            {grouped[status].map((m) => (
              <View key={m.id} className='tms__row' onClick={() => Taro.navigateTo({ url: matchReminderRoute(m.id, teamId, true) })}>
                <Text className='tms__competition'>{m.competition}</Text>
                <Text className='tms__teams'>{m.homeTeamShort} vs {m.awayTeamShort}</Text>
                <Text className='tms__date'>{m.matchDate?.slice(0, 10) ?? '-'}</Text>
              </View>
            ))}
          </View>
        )
      ))}
      {reminder && (
        <Popup visible={reminder.confirming} position='bottom' round lockScroll onClose={reminder.close}>
          <View className='tms__sheet'>
            <Text className='tms__title'>订阅该球队的赛事</Text>
            <Text>{teamName}</Text>
            <Button type='primary' block disabled={reminder.busy} onClick={reminder.subscribe}>确认并订阅</Button>
            <Button fill='none' block disabled={reminder.busy} onClick={reminder.close}>暂不订阅</Button>
          </View>
        </Popup>
      )}
    </View>
  )
}
