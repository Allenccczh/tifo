import { describe, it, expect, vi, beforeEach } from 'vitest'
import Taro from '@tarojs/taro'
import { counterpartDetailUrl, openCounterpartDetail, counterpartKind } from './counterpart'
import type { ChatCounterpart } from '@/types'

function cp(partial: Partial<ChatCounterpart>): ChatCounterpart {
  return {
    id: 7,
    nickname: '对方',
    avatarUrl: '',
    isVerified: false,
    userType: 0,
    playerId: null,
    teamId: null,
    ...partial,
  }
}

describe('counterpartDetailUrl', () => {
  it('pins the role and never falls back to a different profile or guesses legacy identity', () => {
    const player = cp({ role: 'player', userType: 2, playerId: 11, teamId: 12 })
    expect(counterpartDetailUrl(player)).toBe('/pages/home/player-detail/detail?id=11')
    expect(counterpartKind(player)).toBe('player')
    expect(counterpartDetailUrl(cp({ role: 'team', playerId: 11 }))).toBe('')
    expect(counterpartDetailUrl(cp({ role: null, userType: 2, teamId: 12 }))).toBe('')
    expect(counterpartKind(cp({ role: null, userType: 2, teamId: 12 }))).toBeNull()
  })
  it('returns empty for a missing counterpart', () => {
    expect(counterpartDetailUrl(null)).toBe('')
    expect(counterpartDetailUrl(undefined)).toBe('')
  })

  it('routes to player detail for a player', () => {
    expect(counterpartDetailUrl(cp({ userType: 1, playerId: 11 }))).toBe(
      '/pages/home/player-detail/detail?id=11',
    )
  })

  it('routes to team detail for a team', () => {
    expect(counterpartDetailUrl(cp({ userType: 2, teamId: 22 }))).toBe(
      '/pages/home/team-detail/detail?id=22',
    )
  })

  it('prefers team detail for a multi-role user whose active role is team', () => {
    expect(
      counterpartDetailUrl(cp({ userType: 2, playerId: 11, teamId: 22 })),
    ).toBe('/pages/home/team-detail/detail?id=22')
  })

  it('prefers player detail for a multi-role user whose active role is player', () => {
    expect(
      counterpartDetailUrl(cp({ userType: 1, playerId: 11, teamId: 22 })),
    ).toBe('/pages/home/player-detail/detail?id=11')
  })

  it('falls back to the available profile when the active role has none', () => {
    expect(counterpartDetailUrl(cp({ userType: 0, teamId: 22 }))).toBe(
      '/pages/home/team-detail/detail?id=22',
    )
  })

  it('returns empty when no profile exists', () => {
    expect(counterpartDetailUrl(cp({ userType: 9 }))).toBe('')
  })
})

describe('counterpartKind', () => {
  it('returns null for a missing counterpart', () => {
    expect(counterpartKind(null)).toBeNull()
    expect(counterpartKind(undefined)).toBeNull()
  })

  it('labels a player', () => {
    expect(counterpartKind(cp({ userType: 1, playerId: 11 }))).toBe('player')
  })

  it('labels a team', () => {
    expect(counterpartKind(cp({ userType: 2, teamId: 22 }))).toBe('team')
  })

  it('prefers team for a multi-role user whose active role is team', () => {
    expect(counterpartKind(cp({ userType: 2, playerId: 11, teamId: 22 }))).toBe('team')
  })

  it('prefers player for a multi-role user whose active role is player', () => {
    expect(counterpartKind(cp({ userType: 1, playerId: 11, teamId: 22 }))).toBe('player')
  })

  it('falls back to the available profile when the active role has none', () => {
    expect(counterpartKind(cp({ userType: 0, teamId: 22 }))).toBe('team')
    expect(counterpartKind(cp({ userType: 0, playerId: 11 }))).toBe('player')
  })

  it('falls back to the last-active role when no profile exists', () => {
    expect(counterpartKind(cp({ userType: 1 }))).toBe('player')
    expect(counterpartKind(cp({ userType: 2 }))).toBe('team')
  })

  it('returns null for admin / unselected with no profile', () => {
    expect(counterpartKind(cp({ userType: 9 }))).toBeNull()
    expect(counterpartKind(cp({ userType: 0 }))).toBeNull()
  })
})

describe('openCounterpartDetail', () => {
  beforeEach(() => vi.clearAllMocks())

  it('navigates when a detail page exists', () => {
    openCounterpartDetail(cp({ userType: 1, playerId: 11 }))
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: '/pages/home/player-detail/detail?id=11' })
    expect(Taro.showToast).not.toHaveBeenCalled()
  })

  it('toasts when no detail page is available', () => {
    openCounterpartDetail(cp({ userType: 9 }))
    expect(Taro.navigateTo).not.toHaveBeenCalled()
    expect(Taro.showToast).toHaveBeenCalled()
  })
})
