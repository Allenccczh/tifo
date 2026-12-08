import { useRef, useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Popup, Radio, Button } from '@nutui/nutui-react-taro'
import { getMyTeamIdentities, invitePlayer } from '@/services/team-member.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { authStore } from '@/stores/auth'
import { resolveInviteError } from '@/utils/invite'
import type { TeamIdentity, TeamMemberRole } from '@/types'
import './useInviteToTeam.scss'

type InviteRole = Exclude<TeamMemberRole, 'owner'>

/**
 * 「邀请加入球队」通用流程：球员详情页与收藏列表共用。
 * - 仅当当前用户存在可管理（canManage）球队时 canInvite 为 true。
 * - openInvite：游客先走登录引导；只有一支可管理球队直接邀请，多支则弹窗选择球队 + 成员角色。
 * - invitePopup：把弹窗 JSX 交给页面渲染一次，列表页可被多行共用，避免重复请求。
 */
export function useInviteToTeam() {
  const { checkGuest } = useGuestGuard()
  const [teams, setTeams] = useState<TeamIdentity[]>([])
  const [visible, setVisible] = useState(false)
  const [target, setTarget] = useState<{ id: number; name: string } | null>(null)
  const [teamId, setTeamId] = useState<number | undefined>()
  const [role, setRole] = useState<InviteRole>('member')
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)

  // 每次页面展示时刷新可管理球队，保证创建/退出球队后入口可见性同步。
  useDidShow(() => {
    const { token, isGuest } = authStore.getState()
    if (!token || isGuest) {
      setTeams([])
      return
    }
    getMyTeamIdentities()
      .then(({ items }) => setTeams(items.filter((item) => item.canManage)))
      .catch(() => { /* best-effort: 无可管理球队时不展示入口 */ })
  })

  const submit = async (nextTeamId: number | undefined, playerId: number, nextRole: InviteRole) => {
    if (!nextTeamId || submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      await invitePlayer(nextTeamId, playerId, nextRole)
      Taro.showToast({ title: '已发送邀请', icon: 'success' })
      setVisible(false)
    } catch (err) {
      Taro.showToast({ title: resolveInviteError(err), icon: 'none' })
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const openInvite = async (playerId: number, playerName: string) => {
    if (await checkGuest()) return
    if (teams.length === 0) return
    if (teams.length === 1) {
      await submit(teams[0].teamId, playerId, 'member')
      return
    }
    setTarget({ id: playerId, name: playerName })
    setTeamId(teams[0].teamId)
    setRole('member')
    setVisible(true)
  }

  const invitePopup = (
    <Popup visible={visible} position='bottom' onClose={() => setVisible(false)}>
      <View className='invite-popup'>
        <Text className='invite-popup__title'>{target?.name ? `邀请 ${target.name} 加入球队` : '邀请加入球队'}</Text>
        <Text className='invite-popup__label'>选择球队</Text>
        <Radio.Group value={teamId} onChange={(value) => setTeamId(Number(value))}>
          {teams.map((item) => (
            <Radio key={item.teamId} value={item.teamId}>{item.team.teamName}</Radio>
          ))}
        </Radio.Group>
        <Text className='invite-popup__label'>成员角色</Text>
        <Radio.Group direction='horizontal' value={role} onChange={(value) => setRole(value as InviteRole)}>
          <Radio value='member'>成员</Radio>
          <Radio value='admin'>管理员</Radio>
        </Radio.Group>
        <Button
          type='primary'
          block
          loading={submitting}
          onClick={() => target && submit(teamId, target.id, role)}
        >
          确认邀请
        </Button>
      </View>
    </Popup>
  )

  return { canInvite: teams.length > 0, openInvite, invitePopup }
}
