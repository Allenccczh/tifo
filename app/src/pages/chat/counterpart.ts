import Taro from '@tarojs/taro'
import { UserType } from '@/types/user'
import type { ChatCounterpart, ChatRole } from '@/types'

/**
 * Whether a chat counterpart should be shown as a player or a team, or `null`
 * when no role can be determined (e.g. admin / unselected with no profile).
 * Prefer the conversation's fixed role; legacy history has no role. Numeric
 * fallbacks only support older counterpart DTOs.
 */
export function counterpartKind(c?: ChatCounterpart | null): ChatRole | null {
  if (!c) return null
  if (c.role === null) return null
  if (c.role) return c.role
  if (c.userType === UserType.Team && c.teamId != null) return 'team'
  if (c.playerId != null) return 'player'
  if (c.teamId != null) return 'team'
  if (c.userType === UserType.Player) return 'player'
  if (c.userType === UserType.Team) return 'team'
  return null
}

/**
 * Detail page URL for a chat counterpart, or '' when neither a player nor a
 * matching profile is available. Never fall back to another v2 role's profile.
 */
export function counterpartDetailUrl(c?: ChatCounterpart | null): string {
  if (!c) return ''
  if (c.role === null) return ''
  if (c.role === 'player') return c.playerId != null ? `/pages/home/player-detail/detail?id=${c.playerId}` : ''
  if (c.role === 'agent') return c.agentId != null ? `/pages/home/agent-detail/detail?id=${c.agentId}` : ''
  if (c.role === 'team') return c.teamId != null ? `/pages/home/team-detail/detail?id=${c.teamId}` : ''
  if (c.userType === 2 && c.teamId != null) return `/pages/home/team-detail/detail?id=${c.teamId}`
  if (c.playerId != null) return `/pages/home/player-detail/detail?id=${c.playerId}`
  if (c.teamId != null) return `/pages/home/team-detail/detail?id=${c.teamId}`
  return ''
}

/** Navigate to the counterpart's player/team detail, or toast when unavailable. */
export function openCounterpartDetail(c?: ChatCounterpart | null): void {
  const url = counterpartDetailUrl(c)
  if (url) Taro.navigateTo({ url })
  else Taro.showToast({ title: '暂无可查看的档案', icon: 'none' })
}
