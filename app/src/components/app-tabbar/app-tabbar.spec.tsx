import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

const redirectToMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    redirectTo: redirectToMock,
  },
}))

// Mock NutUI Tabbar components to render simple HTML for testing
let capturedOnSwitch: ((index: number) => void) | undefined
let capturedDefaultValue: number | undefined

vi.mock('@nutui/nutui-react-taro', () => {
  const TabbarItem = (props: { title?: string }) => {
    return React.createElement('div', { 'data-testid': 'tab-item', className: 'mock-tab-item' }, props.title)
  }

  const Tabbar = (props: { children?: React.ReactNode; defaultValue?: number; onSwitch?: (index: number) => void }) => {
    capturedOnSwitch = props.onSwitch
    capturedDefaultValue = props.defaultValue
    return React.createElement('nav', { 'data-testid': 'tabbar' }, props.children)
  }
  Tabbar.Item = TabbarItem

  return { Tabbar }
})

// Mock NutUI icons
vi.mock('@nutui/icons-react-taro', () => ({
  Home: () => React.createElement('span', null, 'HomeIcon'),
  Comment: () => React.createElement('span', null, 'CommentIcon'),
  User: () => React.createElement('span', null, 'UserIcon'),
  Setting: () => React.createElement('span', null, 'SettingIcon'),
}))

describe('AppTabbar', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    redirectToMock.mockReset()
    capturedOnSwitch = undefined
    capturedDefaultValue = undefined
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.removeChild(container)
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  // The dev tab is gated at module load, so each env needs a fresh import.
  async function renderTabbar(current: 'home' | 'chat' | 'profile' | 'dev', nodeEnv = 'development') {
    vi.stubEnv('NODE_ENV', nodeEnv)
    vi.resetModules()
    const { default: AppTabbar } = await import('./app-tabbar')
    act(() => {
      createRoot(container).render(React.createElement(AppTabbar, { current }))
    })
  }

  function tabTitles() {
    return Array.from(container.querySelectorAll('.mock-tab-item')).map((el) => el.textContent)
  }

  it('renders all four tab items in a development build', async () => {
    await renderTabbar('home')
    expect(tabTitles()).toEqual(['发现', '消息', '我的', '开发'])
  })

  // Fail-closed: config/index.ts treats every value except exact `development`
  // as a production-shaped build, so unknown envs must omit the dev tab too.
  it.each(['production', 'staging', 'test', ''])('hides the dev tab when NODE_ENV is %o', async (nodeEnv) => {
    await renderTabbar('home', nodeEnv)
    expect(tabTitles()).toEqual(['发现', '消息', '我的'])
  })

  it('never navigates to a dev page in a production build', async () => {
    await renderTabbar('home', 'production')

    act(() => {
      capturedOnSwitch?.(3)
    })

    expect(redirectToMock).not.toHaveBeenCalled()
  })

  it('sets defaultValue to the index of the current tab', async () => {
    await renderTabbar('home')
    expect(capturedDefaultValue).toBe(0)
  })

  it('sets defaultValue to 1 for chat tab', async () => {
    await renderTabbar('chat')
    expect(capturedDefaultValue).toBe(1)
  })

  it('sets defaultValue to 2 for profile tab', async () => {
    await renderTabbar('profile')
    expect(capturedDefaultValue).toBe(2)
  })

  it('sets defaultValue to 3 for dev tab', async () => {
    await renderTabbar('dev')
    expect(capturedDefaultValue).toBe(3)
  })

  it('calls Taro.redirectTo with correct URL on tab switch', async () => {
    await renderTabbar('home')

    // Simulate switching to the chat tab (index 1)
    act(() => {
      capturedOnSwitch?.(1)
    })

    expect(redirectToMock).toHaveBeenCalledWith({ url: '/pages/chat/list/list' })
  })

  it('calls Taro.redirectTo with profile URL on tab switch', async () => {
    await renderTabbar('home')

    act(() => {
      capturedOnSwitch?.(2)
    })

    expect(redirectToMock).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
  })

  it('does not navigate when switching to the already-active tab', async () => {
    await renderTabbar('home')

    act(() => {
      capturedOnSwitch?.(0) // home is already active
    })

    expect(redirectToMock).not.toHaveBeenCalled()
  })

  it('does not navigate for out-of-range index', async () => {
    await renderTabbar('home')

    act(() => {
      capturedOnSwitch?.(99)
    })

    expect(redirectToMock).not.toHaveBeenCalled()
  })
})
