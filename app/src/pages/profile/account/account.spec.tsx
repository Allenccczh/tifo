import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Taro from '@tarojs/taro'
import { manageChatReminder } from '@/utils/chat-reminder'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@tarojs/taro', () => ({
  default: { navigateTo: vi.fn(), showModal: vi.fn() },
  useDidShow: vi.fn(),
}))

vi.mock('@/utils/chat-reminder', () => ({
  manageChatReminder: vi.fn().mockResolvedValue(undefined),
  refreshChatReminder: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  CellGroup: (props: { children?: React.ReactNode }) =>
    React.createElement('div', null, props.children),
  Cell: (props: { title?: React.ReactNode; description?: React.ReactNode; onClick?: () => void }) =>
    React.createElement(
      'div',
      { onClick: props.onClick, 'data-testid': 'cell' },
      props.title,
      props.description,
    ),
}))

const clickRow = async (container: HTMLElement, label: string) => {
  const row = [...container.querySelectorAll('[data-testid="cell"]')].find((el) =>
    el.textContent?.includes(label),
  )
  if (!row) throw new Error(`row not found: ${label}`)
  await act(async () => {
    row.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

// Uses the real ACCOUNT_SECTION so weappOnly filtering and danger styling are
// exercised against the shipped config, not a stub.
describe('AccountPage (second-level 账户管理, #151)', async () => {
  const { default: AccountPage } = await import('./account')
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
    vi.unstubAllEnvs()
  })

  it('shows both 更新密码 and 注销账户 on weapp', async () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(AccountPage)))

    expect(container.textContent).toContain('更新密码')
    expect(container.textContent).toContain('注销账户')
  })

  it('lets WeChat users manage private chat reminders from the account page', async () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(AccountPage)))

    await clickRow(container, '私聊提醒')

    expect(manageChatReminder).toHaveBeenCalledOnce()
  })

  it('keeps 更新密码 visible on H5 instead of hiding the feature', async () => {
    vi.stubEnv('TARO_ENV', 'h5')
    await act(async () => root.render(React.createElement(AccountPage)))

    expect(container.textContent).toContain('更新密码')
    expect(container.textContent).toContain('注销账户')
    expect(container.textContent).not.toContain('私聊提醒')
  })

  it('explains instead of navigating when tapping 更新密码 on H5', async () => {
    vi.stubEnv('TARO_ENV', 'h5')
    await act(async () => root.render(React.createElement(AccountPage)))

    await clickRow(container, '更新密码')

    expect(Taro.showModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: '更新密码', showCancel: false }),
    )
    expect(Taro.navigateTo).not.toHaveBeenCalled()
  })

  it('navigates normally for 注销账户 on H5', async () => {
    vi.stubEnv('TARO_ENV', 'h5')
    await act(async () => root.render(React.createElement(AccountPage)))

    await clickRow(container, '注销账户')

    expect(Taro.navigateTo).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining('account-delete') }),
    )
    expect(Taro.showModal).not.toHaveBeenCalled()
  })

  it('navigates to 更新密码 on weapp', async () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    await act(async () => root.render(React.createElement(AccountPage)))

    await clickRow(container, '更新密码')

    expect(Taro.navigateTo).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining('password') }),
    )
    expect(Taro.showModal).not.toHaveBeenCalled()
  })
})
