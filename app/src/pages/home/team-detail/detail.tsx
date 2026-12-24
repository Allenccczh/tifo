import { useState } from 'react'
import { formatRegion, regionCity } from '@/utils/region'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Cell, CellGroup, Tag, Avatar, Button, Space } from '@nutui/nutui-react-taro'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import TeamMatchStatus from '@/components/team-match-status/team-match-status'
import { getTeamById } from '@/services/team.service'
import { getMembersForTeam, requestJoin } from '@/services/team-member.service'
import { recordViewIfAuthenticated } from '@/services/profile-view.service'
import { getFavoriteStatusIfAuthenticated } from '@/services/favorite.service'
import { useFavorite } from '@/hooks/useFavorite'
import { useGuestGuard } from '@/utils/guestGuard'
import { useAuthStore } from '@/stores/auth'
import { useShallow } from 'zustand/react/shallow'
import { UserType } from '@/types'
import { getAvatarInitial, getAvatarColor, parseJsonArray, getRegistrationSubjects } from '@/utils/helpers'
import { resolveFileUrl } from '@/utils/request'
import { previewImage } from '@/utils/preview'
import { getErrorMessage } from '@/utils/error'
import VerifiedAvatar from '@/components/verified-avatar/verified-avatar'
import type { TeamProfile, TeamMember } from '@/types'
import './detail.scss'

export default function TeamDetailPage() {
  const [team, setTeam] = useState<TeamProfile | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [members, setMembers] = useState<TeamMember[]>([])
  const { favorited, setFavorited, handleFavorite } = useFavorite('team')
  const [requesting, setRequesting] = useState(false)
  const { checkGuest } = useGuestGuard()
  const { userType, userId } = useAuthStore(
    useShallow((s) => ({ userType: s.userType, userId: s.userId })),
  )

  useLoad(async (options) => {
    if (options.id) {
      try {
        const id = Number(options.id)
        const [data, status] = await Promise.all([
          getTeamById(id),
          getFavoriteStatusIfAuthenticated('team', id).catch(() => ({ favorited: false })),
        ])
        setTeam(data)
        setFavorited(status.favorited)
        if (data?.id) {
          recordViewIfAuthenticated(data.id, 'team').catch(() => { /* best-effort */ })
        }
        try {
          const { items } = await getMembersForTeam(data.id)
          setMembers(items)
        } catch {}
      } catch {
        setNotFound(true)
      }
    } else {
      setNotFound(true)
    }
  })

  if (notFound) return <TifoEmpty description="球队不存在或已删除" />
  if (!team) return null

  const registrationTypes = getRegistrationSubjects(team)
  const competitionLocation = [team.competitionLocationProvince, team.competitionLocationCity].filter(Boolean).join(' ')
  const galleryUrls = parseJsonArray(team.galleryUrls)
  const trophyWallUrls = parseJsonArray(team.trophyWallUrls)
  const formerNames = parseJsonArray(team.formerNames)
  const displayName = team.teamName || '球队'
  const logoUrl = resolveFileUrl(team.logoUrl)

  const handleRequestJoin = async () => {
    if (await checkGuest()) return
    setRequesting(true)
    try {
      await requestJoin(team.id)
      Taro.showToast({ title: '已申请，等待球队确认', icon: 'success' })
    } catch (err) {
      Taro.showToast({ title: getErrorMessage(err, '申请失败'), icon: 'none' })
    } finally {
      setRequesting(false)
    }
  }

  const canRequestJoin = userType === UserType.Player && team.userId !== userId

  return (
    <View className="page-container">
      {/* Hero section */}
      <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 16px 16px', background: 'var(--tifo-color-domain-team-bg)' }}>
        <VerifiedAvatar isVerified={team.isVerified} role='team' size={logoUrl ? 80 : 60}>
          {logoUrl
            ? <Image src={logoUrl} style={{ width: '80px', height: '80px', borderRadius: '12px' }} mode="aspectFill" onClick={() => previewImage(logoUrl)} />
            : <Avatar size="large" background={getAvatarColor(displayName)}>{getAvatarInitial(displayName)}</Avatar>
          }
        </VerifiedAvatar>
        <Text style={{ fontSize: '20px', fontWeight: 'bold', marginTop: '12px' }}>{displayName}</Text>
        {team.teamShortName && (
          <Text style={{ fontSize: '14px', color: 'var(--tifo-color-sky-mist-strong)', marginTop: '4px' }}>{team.teamShortName}</Text>
        )}
        <Space style={{ marginTop: '8px' }}>
          {registrationTypes.length > 0 && <Tag type="info" plain>{registrationTypes[0]}</Tag>}
          {team.foundedYear && <Tag plain>{team.foundedYear}年成立</Tag>}
        </Space>
      </View>

      {/* Basic info */}
      <CellGroup title="基本信息" style={{ marginTop: '12px' }}>
        <Cell title="所在地" extra={[formatRegion(team, true), regionCity(team) && team.locationDistrict].filter(Boolean).join(' ')} />
        {team.homeStadium && <Cell title="主场" extra={team.homeStadium} />}
        {registrationTypes.length > 0 && <Cell title="注册主体" extra={registrationTypes.join(' / ')} />}
        {formerNames.length > 0 && <Cell title="曾用名" description={formerNames.join(', ')} />}
      </CellGroup>

      {/* Competition info */}
      {(competitionLocation || team.competitionName) && (
        <CellGroup title="参赛信息" style={{ marginTop: '12px' }}>
          {competitionLocation && <Cell title="参赛地点" extra={competitionLocation} />}
          {team.competitionName && <Cell title="赛事名称" extra={team.competitionName} />}
        </CellGroup>
      )}

      {/* Match status */}
      {team?.id && <TeamMatchStatus teamId={team.id} teamName={team.teamName} />}

      {/* Description */}
      {team.description && (
        <CellGroup title="球队简介" style={{ marginTop: '12px' }}>
          <Cell description={team.description} />
        </CellGroup>
      )}

      {/* Members */}
      {members.length > 0 && (
        <CellGroup title="球队成员" style={{ marginTop: '12px' }}>
          {members.map((m) => (
            <Cell
              key={m.id}
              title={m.player?.realName ?? `球员 #${m.playerId}`}
              extra={[m.role === 'owner' ? '负责人' : m.role === 'admin' ? '管理员' : '成员', m.player?.residenceLocation].filter(Boolean).join(' · ')}
              isLink={m.playerId > 0}
              onClick={() => {
                if (m.playerId > 0) Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${m.playerId}` })
              }}
            />
          ))}
        </CellGroup>
      )}

      {[
        { title: '球队相册', urls: galleryUrls, horizontal: false },
        { title: '奖杯墙', urls: trophyWallUrls, horizontal: true },
      ].filter(({ urls }) => urls.length > 0).map(({ title, urls, horizontal }) => {
        const images = (
          <View className={horizontal ? 'team-detail__trophy-row' : undefined} style={horizontal ? undefined : { display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {urls.map((url, i) => (
              <Image key={i} src={resolveFileUrl(url)} className={horizontal ? 'team-detail__trophy-image' : undefined} style={horizontal ? undefined : { width: '80px', height: '80px', borderRadius: '8px' }} mode="aspectFill" onClick={() => previewImage(urls, url)} />
            ))}
          </View>
        )
        return (
          <CellGroup key={title} title={title} style={{ marginTop: '12px' }}>
            <Cell>{horizontal ? <ScrollView scrollX className="team-detail__trophy-scroll">{images}</ScrollView> : images}</Cell>
          </CellGroup>
        )
      })}

      <View style={{ padding: '16px', display: 'flex', gap: '10px' }}>
        <Button style={{ flex: 1 }} onClick={() => handleFavorite(team.id)}>
          {favorited ? '已收藏' : '收藏'}
        </Button>
        <Button
          type="primary"
          style={{ flex: 1 }}
          onClick={async () => {
            if (await checkGuest()) return
            Taro.navigateTo({ url: `/pages/chat/room/room?targetId=${team.userId}&targetRole=team` })
          }}
        >
          发起私聊
        </Button>
      </View>
      {canRequestJoin && (
        <View style={{ padding: '0 16px 16px' }}>
          <Button type="success" block loading={requesting} onClick={handleRequestJoin}>
            申请加入球队
          </Button>
        </View>
      )}
    </View>
  )
}
