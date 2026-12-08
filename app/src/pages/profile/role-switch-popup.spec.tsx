import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const activateRole = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: { navigateTo: vi.fn(), showToast: vi.fn() },
}))
vi.mock('@nutui/nutui-react-taro', () => ({
  Popup: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
}))
vi.mock('zustand/react/shallow', () => ({ useShallow: (selector: unknown) => selector }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (state: object) => unknown) => selector({
    roles: ['player', 'team'],
    activeRole: 'player',
    activateRole,
  }),
}))

describe('RoleSwitchPopup', async () => {
  const { default: RoleSwitchPopup } = await import('./role-switch-popup')
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    document.body.removeChild(container)
  })

  it('reports the new user type after a successful role switch', async () => {
    const onClose = vi.fn()
    const onSwitchSuccess = vi.fn()
    activateRole.mockResolvedValue(2)
    await act(async () => root.render(React.createElement(RoleSwitchPopup, {
      visible: true,
      onClose,
      onSwitchSuccess,
    })))

    const teamEntry = Array.from(container.querySelectorAll('.role-popup__item'))
      .find((item) => item.textContent === '球队') as HTMLElement
    await act(async () => teamEntry.click())

    expect(activateRole).toHaveBeenCalledWith('team')
    expect(onSwitchSuccess).toHaveBeenCalledWith(2)
    expect(onClose).toHaveBeenCalledOnce()
  })
})
