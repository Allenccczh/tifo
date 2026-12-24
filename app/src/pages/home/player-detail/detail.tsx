import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Cell, CellGroup, Tag, Avatar, Button, Space, Steps, Step } from '@nutui/nutui-react-taro'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { getPlayerById } from '@/services/player.service'
import { getTeamsForPlayer } from '@/services/team-member.service'
import { recordViewIfAuthenticated } from '@/services/profile-view.service'
import { getFavoriteStatusIfAuthenticated } from '@/services/favorite.service'
import { useFavorite } from '@/hooks/useFavorite'
import { useInviteToTeam } from '@/hooks/useInviteToTeam'
import { useGuestGuard } from '@/utils/guestGuard'
import { getAvatarInitial, getAvatarColor, parseJsonArray } from '@/utils/helpers'
import { resolveFileUrl } from '@/utils/request'
import { previewImage } from '@/utils/preview'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import { COMPETITION_TYPE_LABELS } from '@/utils/labels'
import { formatCareerPeriod, sortCareersByRecency } from '@/utils/career'
import type { PlayerProfile, TeamMember } from '@/types'

export default function PlayerDetailPage() {
  const [player, setPlayer] = useState<PlayerProfile | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [teamMemberships, setTeamMemberships] = useState<TeamMember[]>([])
  const { favorited, setFavorited, handleFavorite } = useFavorite('player')
  const { canInvite, openInvite, invitePopup } = useInviteToTeam()
  const { checkGuest } = useGuestGuard()

  useLoad(async (options) => {
    if (options.id) {
      try {
        const id = Number(options.id)
        const [data, status] = await Promise.all([
          getPlayerById(id),
          getFavoriteStatusIfAuthenticated('player', id).catch(() => ({ favorited: false })),
        ])
        setPlayer(data)
        setFavorited(status.favorited)
        if (data?.id) {
          recordViewIfAuthenticated(data.id, 'player').catch(() => { /* best-effort */ })
        }
        try {
          const { items } = await getTeamsForPlayer(data.id)
          setTeamMemberships(items)
        } catch {}
      } catch {
        setNotFound(true)
      }
    } else {
      setNotFound(true)
    }
  })

  if (notFound) return <TifoEmpty description="球员不存在或已删除" />
  if (!player) return null

  const positions = player.positions ?? []
  const tacticalRoles = player.tacticalRoles ?? []
  const careers = sortCareersByRecency(player.careers ?? [])
  const availabilityTypes = parseJsonArray(player.availabilityTypes)
  const displayName = player.realName || '球员'
  const avatarUrl = resolveFileUrl(player.user?.avatarUrl)

  return (
    <View className="page-container">
      {/* Hero section */}
      <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 16px 16px', background: 'var(--tifo-color-domain-player-bg)' }}>
        <VerifiedAvatar isVerified={player.isVerified} size={60}>
          {avatarUrl
            ? <View onClick={() => previewImage(avatarUrl)}>
                <Avatar size="large" src={avatarUrl} />
              </View>
            : <Avatar size="large" background={getAvatarColor(displayName)}>
                {getAvatarInitial(displayName)}
              </Avatar>
          }
        </VerifiedAvatar>
        <Text style={{ fontSize: '20px', fontWeight: 'bold', marginTop: '12px' }}>{displayName}</Text>
        <Space style={{ marginTop: '8px' }}>
          {player.careerStatus && <Tag type={player.careerStatus === '现役' ? 'primary' : 'default'}>{player.careerStatus}</Tag>}
          {player.latestTeam && <Tag plain>{player.latestTeam}</Tag>}
        </Space>
      </View>

      {/* Basic info */}
      <CellGroup title="基本信息" style={{ marginTop: '12px' }}>
        <Cell title="常驻地" extra={player.residenceLocation ?? '-'} />
        {player.nationality && <Cell title="国籍" extra={player.nationality} />}
        <Cell title="性别" extra={player.gender === 1 ? '男' : '女'} />
        {player.birthDate && <Cell title="出生日期" extra={player.birthDate.substring(0, 10)} />}
        <Cell title="身高/体重" extra={`${player.height}cm / ${player.weight}kg`} />
        {player.preferredFoot && <Cell title="惯用脚" extra={player.preferredFoot} />}
      </CellGroup>

      {/* Positions */}
      {positions.length > 0 && (
        <CellGroup title="场上位置" style={{ marginTop: '12px' }}>
          <Cell>
            <Space wrap>
              {positions.map((p) => <Tag key={p.id} type="primary">{p.position.name}</Tag>)}
            </Space>
          </Cell>
        </CellGroup>
      )}

      {/* Tactical roles */}
      {tacticalRoles.length > 0 && (
        <CellGroup title="战术角色" style={{ marginTop: '12px' }}>
          <Cell>
            <Space wrap>
              {tacticalRoles.map((r) => <Tag key={r.id} plain>{r.tacticalRole.name}</Tag>)}
            </Space>
          </Cell>
        </CellGroup>
      )}

      {/* Career */}
      {careers.length > 0 && (
        <CellGroup title="生涯履历" style={{ marginTop: '12px' }}>
          <View style={{ padding: '16px' }}>
            <Steps direction="vertical" type="dot">
              {careers.map((c, i) => (
                <Step key={c.id ?? i} value={i} title={c.teamName} description={`${formatCareerPeriod(c)} · ${COMPETITION_TYPE_LABELS[c.category] || c.category}`} />
              ))}
            </Steps>
          </View>
        </CellGroup>
      )}

      {/* Highlights */}
      {Boolean(player.proHighlights?.length || player.amateurHighlights?.length || player.campusHighlights?.length) && (
        <CellGroup title="高光时刻" style={{ marginTop: '12px' }}>
          {([['职业', player.proHighlights], ['业余', player.amateurHighlights], ['校园', player.campusHighlights]] as const).flatMap(([label, items]) => (items ?? []).map((item, index) => (
            <Cell key={`${label}-${index}`} title={`${label} ${index + 1}`} description={<View style={{ whiteSpace: 'pre-wrap' }}>{item}</View>} />
          )))}
        </CellGroup>
      )}

      {/* Team memberships */}
      {teamMemberships.length > 0 && (
        <CellGroup title="所属球队" style={{ marginTop: '12px' }}>
          {teamMemberships.map((m) => (
            <Cell
              key={m.id}
              title={m.team?.teamName}
              isLink
              onClick={() => Taro.navigateTo({ url: `/pages/home/team-detail/detail?id=${m.teamId}` })}
            />
          ))}
        </CellGroup>
      )}

      {/* Availability */}
      {availabilityTypes.length > 0 && (
        <CellGroup title="求职意向" style={{ marginTop: '12px' }}>
          <Cell>
            <Space wrap>
              {availabilityTypes.map((t) => <Tag key={t} type="warning" plain>{t}</Tag>)}
            </Space>
          </Cell>
        </CellGroup>
      )}

      <View style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <View style={{ display: 'flex', gap: '10px' }}>
          <Button style={{ flex: 1 }} onClick={() => handleFavorite(player.id)}>
            {favorited ? '已收藏' : '收藏'}
          </Button>
          <Button
            type="primary"
            style={{ flex: 1 }}
            onClick={async () => {
              if (await checkGuest()) return
              Taro.navigateTo({ url: `/pages/chat/room/room?targetId=${player.userId}&targetRole=player` })
            }}
          >
            发起私聊
          </Button>
        </View>
        {canInvite && (
          <Button type="primary" fill="outline" block onClick={() => openInvite(player.id, displayName)}>
            邀请加入球队
          </Button>
        )}
      </View>
      {invitePopup}
    </View>
  )
}
