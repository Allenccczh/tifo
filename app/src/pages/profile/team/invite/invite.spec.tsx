import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const navigateToMock = vi.fn()
const showToastMock = vi.fn()
const getMyTeamIdentitiesMock = vi.fn()
const lookupPlayersMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: { navigateTo: navigateToMock, showToast: showToastMock, navigateBack: vi.fn() },
  useLoad: (cb: () => unknown) => { React.useEffect(() => { cb?.() }, []) },
}))

vi.mock('@tarojs/components', () => ({
  View: (props: { children?: React.ReactNode; onClick?: (e: unknown) => void; className?: string }) =>
    React.createElement('div', { onClick: props.onClick, className: props.className }, props.children),
  Text: (props: { children?: React.ReactNode; onClick?: (e: unknown) => void; className?: string }) =>
    React.createElement('span', { onClick: props.onClick, className: props.className }, props.children),
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Button: (props: { children?: React.ReactNode; onClick?: (e: unknown) => void }) =>
    React.createElement('button', { onClick: props.onClick }, props.children),
  Input: (props: { value?: string; onChange?: (v: string) => void }) =>
    React.createElement('input', {
      'data-testid': 'keyword',
      value: props.value,
      onChange: (e: { target: { value: string } }) => props.onChange?.(e.target.value),
    }),
  Radio: Object.assign(
    (props: { children?: React.ReactNode }) => React.createElement('label', null, props.children),
    { Group: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children) },
  ),
  Avatar: (props: { src?: string; children?: React.ReactNode }) =>
    props.src
      ? React.createElement('img', { 'data-testid': 'avatar-img', src: props.src })
      : React.createElement('div', { 'data-testid': 'avatar-initial' }, props.children),
}))

vi.mock('@/services/team-member.service', () => ({
  getMyTeamIdentities: (...args: unknown[]) => getMyTeamIdentitiesMock(...args),
  invitePlayer: vi.fn(),
}))

vi.mock('@/services/player.service', () => ({
  lookupPlayers: (...args: unknown[]) => lookupPlayersMock(...args),
}))

vi.mock('@/utils/guestGuard', () => ({
  useGuestGuard: () => ({ checkGuest: vi.fn().mockResolvedValue(false) }),
}))

vi.mock('@/utils/teamContext', () => ({
  getActiveTeamId: () => 3,
  setActiveTeamId: vi.fn(),
}))

vi.mock('@/utils/request', () => ({
  resolveFileUrl: (url?: string | null) => (url ? `http://localhost:3000${url}` : ''),
}))

vi.mock('@/utils/helpers', () => ({
  getAvatarInitial: (name: string) => name.charAt(0),
  getAvatarColor: () => '#000',
}))

vi.mock('@/utils/error', () => ({ getErrorMessage: (_e: unknown, fb: string) => fb }))

const flush = async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

describe('InvitePage', async () => {
  const { default: InvitePage } = await import('./invite')
  let container: HTMLDivElement

  beforeEach(() => {
    navigateToMock.mockReset()
    getMyTeamIdentitiesMock.mockResolvedValue({
      items: [{ teamId: 3, canManage: true, team: { teamName: '球队A' } }],
    })
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => { document.body.removeChild(container) })

  const search = async () => {
    await act(async () => { createRoot(container).render(React.createElement(InvitePage)) })
    await flush()
    const input = container.querySelector('[data-testid="keyword"]') as HTMLInputElement
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!
      setter.call(input, '张三')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const searchBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === '搜索')!
    await act(async () => { searchBtn.click() })
    await flush()
  }

  it('renders the player avatar image when avatarUrl is present', async () => {
    lookupPlayersMock.mockResolvedValue({
      items: [{ id: 7, realName: '张三', user: { nickname: '阿三', avatarUrl: '/uploads/a.jpg' } }],
    })
    await search()
    const img = container.querySelector('[data-testid="avatar-img"]') as HTMLImageElement
    expect(img).toBeTruthy()
    expect(img.src).toContain('/uploads/a.jpg')
  })

  it('navigates to the player detail page when 详情 is tapped', async () => {
    lookupPlayersMock.mockResolvedValue({
      items: [{ id: 7, realName: '张三', user: { nickname: '阿三' } }],
    })
    await search()
    const detail = Array.from(container.querySelectorAll('span')).find((s) => s.textContent === '详情')!
    expect(detail).toBeTruthy()
    await act(async () => { detail.click() })
    expect(navigateToMock).toHaveBeenCalledWith({ url: '/pages/home/player-detail/detail?id=7' })
  })
})
