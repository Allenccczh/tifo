import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const hooks = vi.hoisted(() => ({
  load: undefined as ((options: Record<string, string>) => Promise<void> | void) | undefined,
  checkGuest: vi.fn(),
  navigateTo: vi.fn(),
  reLaunch: vi.fn(),
  getPlayerById: vi.fn(),
  getTeamById: vi.fn(),
  getJobById: vi.fn(),
  getMatchById: vi.fn(),
  getFavoriteStatusIfAuthenticated: vi.fn(),
  getTeamsForPlayer: vi.fn(),
  getMembersForTeam: vi.fn(),
  recordViewIfAuthenticated: vi.fn(),
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    navigateTo: (...args: unknown[]) => hooks.navigateTo(...args),
    reLaunch: (...args: unknown[]) => hooks.reLaunch(...args),
    redirectTo: vi.fn(),
    navigateBack: vi.fn(),
    getCurrentPages: () => [],
    showToast: vi.fn(),
  },
  useLoad: (cb: typeof hooks.load) => { hooks.load = cb },
  useDidShow: vi.fn(),
}))
vi.mock('@tarojs/components', () => ({
  View: (props: { children?: React.ReactNode; onClick?: () => void }) => React.createElement('div', { onClick: props.onClick }, props.children),
  Text: (props: { children?: React.ReactNode; onClick?: () => void }) => React.createElement('span', { onClick: props.onClick }, props.children),
  Image: (props: { src?: string }) => React.createElement('img', { src: props.src }),
  ScrollView: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
}))
vi.mock('@nutui/nutui-react-taro', () => ({
  Cell: (props: { title?: React.ReactNode; extra?: React.ReactNode; description?: React.ReactNode; children?: React.ReactNode }) =>
    React.createElement('div', null, props.title, props.extra, props.description, props.children),
  CellGroup: (props: { title?: React.ReactNode; children?: React.ReactNode }) => React.createElement('div', null, props.title, props.children),
  Tag: (props: { children?: React.ReactNode }) => React.createElement('span', null, props.children),
  Avatar: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
  Button: (props: { children?: React.ReactNode; onClick?: () => void }) => React.createElement('button', { onClick: props.onClick }, props.children),
  Space: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
  Steps: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
  Step: (props: { title?: React.ReactNode }) => React.createElement('div', null, props.title),
  Divider: () => React.createElement('hr'),
}))
vi.mock('@/utils/guestGuard', () => ({
  useGuestGuard: () => ({ checkGuest: (...args: unknown[]) => hooks.checkGuest(...args) }),
}))
vi.mock('@/services/player.service', () => ({ getPlayerById: (...args: unknown[]) => hooks.getPlayerById(...args) }))
vi.mock('@/services/team.service', () => ({ getTeamById: (...args: unknown[]) => hooks.getTeamById(...args) }))
vi.mock('@/services/job.service', () => ({ getJobById: (...args: unknown[]) => hooks.getJobById(...args) }))
vi.mock('@/services/match.service', () => ({ getMatchById: (...args: unknown[]) => hooks.getMatchById(...args) }))
vi.mock('@/services/favorite.service', () => ({
  getFavoriteStatusIfAuthenticated: (...args: unknown[]) => hooks.getFavoriteStatusIfAuthenticated(...args),
  saveFavorite: vi.fn(),
  removeFavorite: vi.fn(),
}))
vi.mock('@/services/team-member.service', () => ({
  getTeamsForPlayer: (...args: unknown[]) => hooks.getTeamsForPlayer(...args),
  getMembersForTeam: (...args: unknown[]) => hooks.getMembersForTeam(...args),
  requestJoin: vi.fn(),
}))
vi.mock('@/services/profile-view.service', () => ({
  recordViewIfAuthenticated: (...args: unknown[]) => hooks.recordViewIfAuthenticated(...args),
}))
vi.mock('@/hooks/useInviteToTeam', () => ({
  useInviteToTeam: () => ({ canInvite: false, openInvite: vi.fn(), invitePopup: null }),
}))
vi.mock('@/components/team-match-status/team-match-status', () => ({ default: () => null }))
vi.mock('@/components/verified-avatar/verified-avatar', () => ({ default: ({ children }: { children?: React.ReactNode }) => children }))
vi.mock('@/components/tifo-empty/tifo-empty', () => ({ default: ({ title, description }: { title?: string; description?: string }) => React.createElement('div', null, title, description) }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (url?: string | null) => url ?? '' }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: { userType: number; userId: null }) => unknown) => selector({ userType: 0, userId: null }),
  authStore: { getState: () => ({ token: null, isGuest: false, userType: 0, userId: null }) },
}))

import PlayerDetailPage from './player-detail/detail'
import TeamDetailPage from './team-detail/detail'
import JobDetailPage from './job-detail/detail'
import MatchDetailPage from './match-detail/detail'

describe('home detail pages anonymous browsing', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    hooks.load = undefined
    hooks.checkGuest.mockReset().mockResolvedValue(true)
    hooks.navigateTo.mockReset()
    hooks.reLaunch.mockReset()
    hooks.getFavoriteStatusIfAuthenticated.mockReset().mockResolvedValue({ favorited: false })
    hooks.getTeamsForPlayer.mockReset().mockResolvedValue({ items: [] })
    hooks.getMembersForTeam.mockReset().mockResolvedValue({ items: [] })
    hooks.recordViewIfAuthenticated.mockReset().mockResolvedValue(undefined)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
  })

  const clickButton = async (label: string) => {
    const button = Array.from(container.querySelectorAll('button')).find((el) => el.textContent === label)
    expect(button).toBeDefined()
    await act(async () => { button!.click() })
  }

  it('loads player detail anonymously and prompts login only on favorite or chat', async () => {
    hooks.getPlayerById.mockResolvedValue({
      id: 7, userId: 70, realName: '宋翌阳', gender: 1, height: 185, weight: 75,
      residenceLocation: '上海市', positions: [], tacticalRoles: [], careers: [],
    })
    await act(async () => root.render(React.createElement(PlayerDetailPage)))
    await act(async () => { await hooks.load?.({ id: '7' }) })

    expect(container.textContent).toContain('宋翌阳')
    expect(hooks.checkGuest).not.toHaveBeenCalled()

    await clickButton('收藏')
    expect(hooks.checkGuest).toHaveBeenCalledTimes(1)

    await clickButton('发起私聊')
    expect(hooks.checkGuest).toHaveBeenCalledTimes(2)
    expect(hooks.navigateTo).not.toHaveBeenCalled()
  })

  it('loads team detail anonymously and prompts login only on favorite or chat', async () => {
    hooks.getTeamById.mockResolvedValue({
      id: 8, userId: 80, teamName: '海港青年队', locationProvince: '上海市', locationCity: '上海市',
    })
    await act(async () => root.render(React.createElement(TeamDetailPage)))
    await act(async () => { await hooks.load?.({ id: '8' }) })

    expect(container.textContent).toContain('海港青年队')
    expect(hooks.checkGuest).not.toHaveBeenCalled()

    await clickButton('收藏')
    expect(hooks.checkGuest).toHaveBeenCalledTimes(1)

    await clickButton('发起私聊')
    expect(hooks.checkGuest).toHaveBeenCalledTimes(2)
    expect(hooks.navigateTo).not.toHaveBeenCalled()
  })

  it('loads job detail anonymously and prompts login only on favorite or contact', async () => {
    hooks.getJobById.mockResolvedValue({
      id: 9, title: '前锋试训', headcount: 2, team: { id: 8, userId: 80, teamName: '海港青年队' },
    })
    await act(async () => root.render(React.createElement(JobDetailPage)))
    await act(async () => { await hooks.load?.({ id: '9' }) })

    expect(container.textContent).toContain('前锋试训')
    expect(hooks.checkGuest).not.toHaveBeenCalled()

    await clickButton('收藏')
    expect(hooks.checkGuest).toHaveBeenCalledTimes(1)

    await clickButton('联系')
    expect(hooks.checkGuest).toHaveBeenCalledTimes(2)
    expect(hooks.navigateTo).not.toHaveBeenCalled()
  })

  it('loads match detail anonymously without redirecting to login', async () => {
    hooks.getMatchById.mockResolvedValue({
      id: 10, competition: '城市联赛', homeTeam: '甲队', awayTeam: '乙队',
      status: 'upcoming', matchDate: '2026-12-30', matchTime: '19:30', venue: '世纪公园球场',
    })
    await act(async () => root.render(React.createElement(MatchDetailPage)))
    await act(async () => { await hooks.load?.({ id: '10' }) })

    expect(container.textContent).toContain('城市联赛')
    expect(hooks.reLaunch).not.toHaveBeenCalled()
    expect(hooks.checkGuest).not.toHaveBeenCalled()
  })
})
