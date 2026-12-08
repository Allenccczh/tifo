import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const mocks = vi.hoisted(() => ({
  load: undefined as ((options: Record<string, string>) => void) | undefined,
  emit: vi.fn(), navigateBack: vi.fn(),
  show: undefined as (() => void) | undefined,
  userType: 2,
  getMyTeam: vi.fn(), getMyPlayer: vi.fn(), getCardTemplates: vi.fn(), drawStatusCard: vi.fn(),
}))
vi.mock('@tarojs/taro', () => ({ default: { navigateTo: vi.fn(), navigateBack: mocks.navigateBack, getCurrentInstance: () => ({ page: { getOpenerEventChannel: () => ({ emit: mocks.emit }) } }), getStorageSync: () => undefined }, useLoad: (callback: typeof mocks.load) => { mocks.load = callback }, useDidShow: (callback: () => void) => { mocks.show = callback } }))
vi.mock('@tarojs/components', () => ({ View: 'div', Text: 'span', Canvas: 'canvas', Image: 'img' }))
vi.mock('@nutui/nutui-react-taro', () => ({ Button: ({ children, disabled, onClick }: any) => React.createElement('button', { disabled, onClick }, children), Checkbox: ({ checked }: any) => React.createElement('input', { type: 'checkbox', checked, readOnly: true }), CellGroup: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children), Cell: ({ title, extra, onClick }: any) => React.createElement('div', { 'data-template': true, onClick }, title, extra) }))
vi.mock('@/components/tifo-empty/tifo-empty', () => ({ default: ({ description }: { description: string }) => React.createElement('div', null, description) }))
vi.mock('@/utils/guestGuard', () => ({ useGuestGuard: () => ({ checkGuest: async () => false }) }))
vi.mock('@/stores/auth', () => ({ authStore: { getState: () => ({ userType: mocks.userType }) } }))
vi.mock('@/services/team.service', () => ({ getMyTeam: mocks.getMyTeam }))
vi.mock('@/services/player.service', () => ({ getMyPlayer: mocks.getMyPlayer }))
vi.mock('@/services/card.service', () => ({ getCardTemplates: mocks.getCardTemplates }))
vi.mock('@/utils/canvas', () => ({ drawStatusCard: mocks.drawStatusCard, getCardImagePath: async () => 'thumbnail.png' }))

describe('card template selection', async () => {
  const { default: CardSelectPage } = await import('./select')
  let container: HTMLDivElement
  let root: Root
  beforeEach(() => {
    mocks.emit.mockClear()
    mocks.navigateBack.mockClear()
    mocks.userType = 2
    mocks.getMyTeam.mockReset().mockResolvedValue({ id: 9, teamName: '球队' })
    mocks.getMyPlayer.mockReset().mockResolvedValue({ id: 7, realName: '球员' })
    mocks.getCardTemplates.mockReset().mockResolvedValue([1, 2, 3].map((id) => ({ id, name: `模板${id}`, configJson: {} })))
    mocks.drawStatusCard.mockReset().mockResolvedValue(undefined)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root.render(React.createElement(CardSelectPage)))
  })
  afterEach(() => { act(() => root.unmount()); container.remove() })

  it('draws each template with the owned team rather than the player profile', async () => {
    await act(async () => mocks.show?.())
    expect(mocks.drawStatusCard).toHaveBeenCalledTimes(3)
    expect(mocks.drawStatusCard.mock.calls.every((call) => call[1].kind === 'team' && call[1].profile.id === 9 && call[3] === 0.2)).toBe(true)
    expect(mocks.getMyPlayer).not.toHaveBeenCalled()
    expect(container.querySelectorAll('.card-select__poster')).toHaveLength(3)
  })

  it.each([2, 3])('requires selection and emits template %s only on confirmation', async (id) => {
    await act(async () => { mocks.load?.({ mode: 'send' }); mocks.show?.() })
    const button = container.querySelector('button')!
    expect(button.disabled).toBe(true)
    expect(mocks.emit).not.toHaveBeenCalled()
    await act(async () => (container.querySelectorAll('[data-template]')[id - 1] as HTMLElement).click())
    expect(container.querySelectorAll('input:checked')).toHaveLength(1)
    expect(mocks.emit).not.toHaveBeenCalled()
    await act(async () => button.click())
    expect(mocks.emit).toHaveBeenCalledWith('statusCardSelected', { templateId: id })
    expect(mocks.navigateBack).toHaveBeenCalledTimes(1)
  })

  it('shows an empty state when the owned team does not exist', async () => {
    mocks.getMyTeam.mockRejectedValue(new Error('missing'))
    await act(async () => mocks.show?.())
    expect(container.textContent).toContain('请先完善球队档案')
    expect(mocks.drawStatusCard).not.toHaveBeenCalled()
  })

  it('discards the previous team load after changing to player identity', async () => {
    let finish!: (team: { id: number; teamName: string }) => void
    mocks.getMyTeam.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    await act(async () => mocks.show?.())
    mocks.userType = 1
    await act(async () => mocks.show?.())
    await act(async () => finish({ id: 9, teamName: '旧球队' }))
    expect(mocks.drawStatusCard.mock.calls.every((call) => call[1].kind === 'player')).toBe(true)
    expect(container.querySelectorAll('.card-select__poster')).toHaveLength(3)
  })
})
