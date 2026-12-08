import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Button, Empty } from '@nutui/nutui-react-taro'
import { approveRequest, getJoinRequests, getMembersForTeam, getMyTeamIdentities, leaveTeam, removeMember, updateMemberRole } from '@/services/team-member.service'
import { getActiveTeamId, setActiveTeamId, clearActiveTeamId } from '@/utils/teamContext'
import { confirmAndExecute } from '@/utils/toast'
import { useGuestGuard } from '@/utils/guestGuard'
import type { TeamIdentity, TeamMember, TeamMemberRole } from '@/types'
import './identities.scss'

const ROLE_LABEL: Record<TeamMemberRole, string> = {
  owner: '负责人',
  admin: '管理员',
  member: '成员',
}

export default function TeamIdentitiesPage() {
  const [items, setItems] = useState<TeamIdentity[]>([])
  const [members, setMembers] = useState<TeamMember[]>([])
  const [requests, setRequests] = useState<TeamMember[]>([])
  const [activeTeamId, setActive] = useState<number | undefined>(getActiveTeamId())
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()

  const loadMembers = async (teamId: number) => {
    const [{ items: nextMembers }, { items: nextRequests }] = await Promise.all([
      getMembersForTeam(teamId),
      getJoinRequests(),
    ])
    setMembers(nextMembers)
    setRequests(nextRequests.filter((r) => r.teamId === teamId))
  }

  useLoad(async () => {
    if (await checkGuest()) return
    const { items: nextItems } = await getMyTeamIdentities()
    setItems(nextItems)
    if (!activeTeamId && nextItems.length) {
      setActive(nextItems[0].teamId)
      setActiveTeamId(nextItems[0].teamId)
    }
    const active = nextItems.find((item) => item.teamId === (activeTeamId || nextItems[0]?.teamId))
    if (active?.canManage) await loadMembers(active.teamId)
    setLoaded(true)
  })

  const handleSelect = async (item: TeamIdentity) => {
    setActiveTeamId(item.teamId)
    setActive(item.teamId)
    setMembers([])
    if (item.canManage) await loadMembers(item.teamId)
    Taro.showToast({ title: '已切换球队', icon: 'success' })
  }

  const handleRoleChange = async (member: TeamMember, role: Exclude<TeamMemberRole, 'owner'>) => {
    await updateMemberRole(member.id, role)
    Taro.showToast({ title: '角色已更新', icon: 'success' })
    if (activeTeamId) await loadMembers(activeTeamId)
  }

  const handleRemove = async (member: TeamMember) => {
    await confirmAndExecute(
      { title: '移除成员', content: `确认移除 ${member.player?.realName ?? '该成员'}？` },
      async () => {
        await removeMember(member.id)
        Taro.showToast({ title: '已移除', icon: 'success' })
        if (activeTeamId) await loadMembers(activeTeamId)
      },
    )
  }

  const handleApprove = async (request: TeamMember, action: 'accept' | 'reject') => {
    await approveRequest(request.id, action)
    Taro.showToast({ title: action === 'accept' ? '已通过申请' : '已拒绝申请', icon: 'success' })
    if (activeTeamId) await loadMembers(activeTeamId)
  }

  const viewPlayer = (player?: TeamMember['player']) => {
    if (player?.id) {
      Taro.navigateTo({ url: `/pages/home/player-detail/detail?id=${player.id}` })
    }
  }

  const handleLeave = async (item: TeamIdentity) => {
    if (item.membershipId == null) return
    const res = await Taro.showModal({ title: '退出球队', content: `退出后将不再是「${item.team.teamName}」的成员，确认退出？` })
    if (!res.confirm) return
    await leaveTeam(item.membershipId)
    Taro.showToast({ title: '已退出球队', icon: 'success' })
    const { items: nextItems } = await getMyTeamIdentities()
    setItems(nextItems)
    if (item.teamId === activeTeamId) {
      const next = nextItems[0]
      setActive(next?.teamId)
      if (next) setActiveTeamId(next.teamId)
      else clearActiveTeamId()
      setMembers([])
      if (next?.canManage) await loadMembers(next.teamId)
    }
  }

  const activeIdentity = items.find((item) => item.teamId === activeTeamId)

  if (!loaded) return <View className='team-identities__loading'>加载中…</View>

  if (items.length === 0) {
    return <View className='team-identities'><Empty title='暂无球队身份' description='创建球队或接受球队邀请后会出现在这里' /></View>
  }

  return (
    <View className='team-identities'>
      <Text className='team-identities__hint'>当前球队会用于发布职位、邀请球员等球队操作。</Text>
      {items.map((item) => {
        const active = item.teamId === activeTeamId
        return (
          <View
            key={`${item.teamId}-${item.membershipId ?? 'owner'}`}
            className={`team-identities__row ${active ? 'team-identities__row--active' : ''}`}
            onClick={() => handleSelect(item)}
          >
            <View className='team-identities__main'>
              <Text className='team-identities__title'>{item.team.teamName}</Text>
              <Text className='team-identities__subtitle'>{item.canManage ? '可管理球队' : '仅成员身份'}</Text>
            </View>
            <View className='team-identities__trailing'>
              <View className='team-identities__meta'>
                <Text className='team-identities__role'>{ROLE_LABEL[item.role]}</Text>
                {active && <Text className='team-identities__active'>当前</Text>}
              </View>
              {item.membershipId != null && (
                <Button
                  className='team-identities__leave'
                  size='small'
                  fill='outline'
                  type='danger'
                  onClick={(e) => { e.stopPropagation(); handleLeave(item) }}
                >
                  退出
                </Button>
              )}
            </View>
          </View>
        )
      })}
      {activeIdentity?.canManage && (
        <View className='team-identities__members'>
          {requests.length > 0 && (
            <View className='team-identities__requests'>
              <Text className='team-identities__members-title'>入队申请（{requests.length}）</Text>
              {requests.map((req) => (
                <View key={`req-${req.id}`} className='team-identities__member-row'>
                  <View
                    className='team-identities__member-main team-identities__member-main--link'
                    onClick={() => viewPlayer(req.player)}
                  >
                    <Text className='team-identities__member-name'>{req.player?.realName ?? `球员 #${req.playerId}`}</Text>
                    <Text className='team-identities__member-meta'>申请加入{req.player?.residenceLocation ? ` · ${req.player.residenceLocation}` : ''}</Text>
                    <Text className='team-identities__view-detail'>查看资料 ›</Text>
                  </View>
                  <View className='team-identities__member-actions'>
                    <Button size='small' type='primary' onClick={() => handleApprove(req, 'accept')}>通过</Button>
                    <Button size='small' onClick={() => handleApprove(req, 'reject')}>拒绝</Button>
                  </View>
                </View>
              ))}
            </View>
          )}
          <Text className='team-identities__members-title'>成员管理</Text>
          {members.map((member) => {
            const locked = member.role === 'owner' || member.id === 0
            return (
              <View key={`${member.id}-${member.playerId}`} className='team-identities__member-row'>
                <View className='team-identities__member-main'>
                  <Text className='team-identities__member-name'>{member.player?.realName ?? `球员 #${member.playerId}`}</Text>
                  <Text className='team-identities__member-meta'>{ROLE_LABEL[member.role]}{member.player?.residenceLocation ? ` · ${member.player.residenceLocation}` : ''}</Text>
                </View>
                {locked ? (
                  <Text className='team-identities__locked'>固定</Text>
                ) : (
                  <View className='team-identities__member-actions'>
                    <Button
                      size='small'
                      fill='outline'
                      onClick={() => handleRoleChange(member, member.role === 'admin' ? 'member' : 'admin')}
                    >
                      {member.role === 'admin' ? '设为成员' : '设为管理员'}
                    </Button>
                    <Button size='small' fill='outline' type='danger' onClick={() => handleRemove(member)}>移除</Button>
                  </View>
                )}
              </View>
            )
          })}
        </View>
      )}
    </View>
  )
}
