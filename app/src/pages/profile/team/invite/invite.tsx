import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Button, Input, Radio, Avatar } from '@nutui/nutui-react-taro'
import { getMyTeamIdentities, invitePlayer } from '@/services/team-member.service'
import { lookupPlayers } from '@/services/player.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { getActiveTeamId, setActiveTeamId } from '@/utils/teamContext'
import { resolveFileUrl } from '@/utils/request'
import { getAvatarInitial, getAvatarColor } from '@/utils/helpers'
import { getErrorMessage } from '@/utils/error'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import type { TeamIdentity, TeamMemberRole, PlayerLookupResult } from '@/types'
import './invite.scss'

export default function InvitePage() {
  const [identities, setIdentities] = useState<TeamIdentity[]>([])
  const [teamId, setTeamId] = useState<number | undefined>(getActiveTeamId())
  const [role, setRole] = useState<Exclude<TeamMemberRole, 'owner'>>('member')
  const [keyword, setKeyword] = useState('')
  const [results, setResults] = useState<PlayerLookupResult[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [selected, setSelected] = useState<PlayerLookupResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const { checkGuest } = useGuestGuard()

  useLoad(async () => {
    if (await checkGuest()) return
    const { items } = await getMyTeamIdentities()
    const manageable = items.filter((item) => item.canManage)
    setIdentities(manageable)
    const active = manageable.find((item) => item.teamId === getActiveTeamId()) ?? manageable[0]
    if (active) {
      setTeamId(active.teamId)
      setActiveTeamId(active.teamId)
    }
  })

  const selectTeam = (nextTeamId: number) => {
    setTeamId(nextTeamId)
    setActiveTeamId(nextTeamId)
  }

  const openPlayerDetail = (playerId: number) => {
    Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${playerId}` })
  }

  const handleSearch = async () => {
    const kw = keyword.trim()
    if (!kw) {
      Taro.showToast({ title: '请输入姓名/昵称/手机号', icon: 'none' })
      return
    }
    setSearching(true)
    setSelected(null)
    try {
      const { items } = await lookupPlayers(kw)
      setResults(items)
      setSearched(true)
    } catch (err) {
      Taro.showToast({ title: getErrorMessage(err, '搜索失败'), icon: 'none' })
    } finally {
      setSearching(false)
    }
  }

  const handleInvite = async () => {
    if (!teamId) {
      Taro.showToast({ title: '未找到球队', icon: 'none' })
      return
    }
    if (!selected) {
      Taro.showToast({ title: '请先选择球员', icon: 'none' })
      return
    }
    setSubmitting(true)
    try {
      await invitePlayer(teamId, selected.id, role)
      Taro.showToast({ title: '已发送邀请', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 800)
    } catch (err) {
      Taro.showToast({ title: getErrorMessage(err, '邀请失败'), icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View className='invite'>
      <View className='invite__teams'>
        <Text className='invite__section-title'>邀请球队</Text>
        {identities.length > 0 ? (
          <View className='invite__team-list'>
            {identities.map((item) => (
              <View
                key={item.teamId}
                className={`invite__team-chip${item.teamId === teamId ? ' invite__team-chip--active' : ''}`}
                onClick={() => selectTeam(item.teamId)}
              >
                {item.team.teamName}
              </View>
            ))}
          </View>
        ) : (
          <Text className='invite__empty'>暂无可管理球队</Text>
        )}
      </View>

      <View className='invite__search'>
        <Text className='invite__section-title'>搜索球员</Text>
        <View className='invite__search-bar'>
          <Input
            className='invite__search-input'
            placeholder='输入姓名 / 昵称 / 手机号'
            value={keyword}
            onChange={(value) => setKeyword(value)}
          />
          <Button type='primary' size='small' loading={searching} onClick={handleSearch}>搜索</Button>
        </View>
      </View>

      {searched && (
        <View className='invite__results'>
          {results.length === 0 ? (
            <Text className='invite__empty'>未找到匹配球员</Text>
          ) : (
            results.map((p) => {
              const name = p.realName || p.user?.nickname || `球员 #${p.id}`
              const avatarUrl = resolveFileUrl(p.user?.avatarUrl)
              return (
                <View
                  key={p.id}
                  className={`invite__result${selected?.id === p.id ? ' invite__result--active' : ''}`}
                  onClick={() => setSelected(p)}
                >
                  <VerifiedAvatar isVerified={p.isVerified} size={32}>
                    {avatarUrl
                      ? <Avatar size='small' src={avatarUrl} />
                      : <Avatar size='small' background={getAvatarColor(name)}>{getAvatarInitial(name)}</Avatar>}
                  </VerifiedAvatar>
                  <View className='invite__result-main'>
                    <Text className='invite__result-name'>{name}</Text>
                    <Text className='invite__result-meta'>{[p.user?.nickname, p.residenceLocation].filter(Boolean).join(' · ') || '球员'}</Text>
                  </View>
                  {selected?.id === p.id && <Text className='invite__result-check'>已选</Text>}
                  <Text
                    className='invite__result-detail'
                    onClick={(e) => {
                      e.stopPropagation()
                      openPlayerDetail(p.id)
                    }}
                  >详情</Text>
                </View>
              )
            })
          )}
        </View>
      )}

      <View className='invite__role'>
        <Text className='invite__section-title'>成员角色</Text>
        <Radio.Group direction='horizontal' value={role} onChange={(value) => setRole(value as Exclude<TeamMemberRole, 'owner'>)}>
          <Radio value='member'>成员</Radio>
          <Radio value='admin'>管理员</Radio>
        </Radio.Group>
      </View>

      <Button type='primary' block loading={submitting} disabled={!selected} onClick={handleInvite}>
        {selected ? `邀请 ${selected.realName || selected.user?.nickname || ''}` : '邀请'}
      </Button>
    </View>
  )
}
