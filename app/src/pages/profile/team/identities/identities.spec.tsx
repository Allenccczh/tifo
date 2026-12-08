import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const navigateToMock = vi.fn()
const getMyTeamIdentitiesMock = vi.fn()
const getMembersForTeamMock = vi.fn()
const getJoinRequestsMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: { navigateTo: navigateToMock, showToast: vi.fn(), showModal: vi.fn() },
  useLoad: (cb: () => unknown) => { React.useEffect(() => { cb?.() }, []) },
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Button: (props: { children?: React.ReactNode; onClick?: () => void }) =>
    React.createElement('button', { onClick: props.onClick }, props.children),
  Empty: (props: { title?: string }) => React.createElement('div', { 'data-testid': 'empty' }, props.title),
}))

vi.mock('@/services/team-member.service', () => ({
  approveRequest: vi.fn(),
  getJoinRequests: (...args: unknown[]) => getJoinRequestsMock(...args),
  getMembersForTeam: (...args: unknown[]) => getMembersForTeamMock(...args),
  getMyTeamIdentities: (...args: unknown[]) => getMyTeamIdentitiesMock(...args),
  leaveTeam: vi.fn(),
  removeMember: vi.fn(),
  updateMemberRole: vi.fn(),
}))

vi.mock('@/utils/teamContext', () => ({
  getActiveTeamId: () => undefined,
  setActiveTeamId: vi.fn(),
  clearActiveTeamId: vi.fn(),
}))

vi.mock('@/utils/toast', () => ({ confirmAndExecute: vi.fn() }))

vi.mock('@/utils/guestGuard', () => ({
  useGuestGuard: () => ({ checkGuest: vi.fn().mockResolvedValue(false) }),
}))

const flush = async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

describe('TeamIdentitiesPage join requests', async () => {
  const { default: TeamIdentitiesPage } = await import('./identities')
  let container: HTMLDivElement

  beforeEach(() => {
    navigateToMock.mockReset()
    getMyTeamIdentitiesMock.mockResolvedValue({
      items: [{ membershipId: null, teamId: 1, team: { id: 1, teamName: '测试队' }, role: 'owner', canManage: true }],
      total: 1,
    })
    getMembersForTeamMock.mockResolvedValue({ items: [], total: 0 })
    getJoinRequestsMock.mockResolvedValue({
      items: [{
        id: 10, teamId: 1, playerId: 7, status: 'requested', role: 'member',
        invitedBy: null, invitedAt: '', joinedAt: null,
        player: { id: 7, userId: 70, realName: '张三', residenceLocation: '上海' },
      }],
      total: 1,
    })
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => { document.body.removeChild(container) })

  it('lets the reviewer open the applicant detail before deciding', async () => {
    await act(async () => {
      createRoot(container).render(React.createElement(TeamIdentitiesPage))
    })
    await flush()

    expect(container.textContent).toContain('入队申请')
    expect(container.textContent).toContain('张三')
    expect(container.textContent).toContain('查看资料')

    const link = container.querySelector('.team-identities__member-main--link') as HTMLElement
    expect(link).toBeTruthy()

    await act(async () => { link.click() })
    expect(navigateToMock).toHaveBeenCalledWith({ url: '/pages/home/player-detail/detail?id=7' })
  })
})
