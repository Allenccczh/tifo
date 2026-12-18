import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import Taro from '@tarojs/taro'
import ReviewReminderView from './review-reminder'
import { getReminder, refreshReminder, updateReminder } from '@/services/review-notification.service'

const { lifecycle } = vi.hoisted(() => ({ lifecycle: { show: () => {} } }))
vi.mock('@tarojs/taro', () => ({
  default: { login: vi.fn(), showToast: vi.fn(), setClipboardData: vi.fn().mockResolvedValue({}) },
  useDidShow: (fn: () => void) => { lifecycle.show = fn },
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => 12 }))
vi.mock('@/services/review-notification.service', () => ({
  getReminder: vi.fn(), refreshReminder: vi.fn(), updateReminder: vi.fn(),
}))
vi.mock('@tarojs/components', () => ({
  View: 'div', Text: 'span',
  OfficialAccount: ({ onError }: { onError: () => void }) => <button onClick={onError}>原生组件</button>,
}))
vi.mock('@nutui/nutui-react-taro', () => ({
  Popup: ({ visible, children }: React.PropsWithChildren<{ visible: boolean }>) => visible ? <div>{children}</div> : null,
  Button: ({ onClick, children }: React.PropsWithChildren<{ onClick: () => void }>) => <button onClick={onClick}>{children}</button>,
  Cell: ({ extra }: { extra: React.ReactNode }) => <div>{extra}</div>,
  Switch: ({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) =>
    <button onClick={() => onChange(!checked)}>{checked ? '关闭' : '开启'}</button>,
}))

describe('审核结果提醒', () => {
  const initial = { available: true, enabled: false, verified: false, following: false, name: '测试号' }
  const waiting = { ...initial, enabled: true, verified: true }
  let container: HTMLDivElement
  let root: Root
  const click = (label: string) => act(async () => {
    Array.from(container.querySelectorAll('button')).find(b => b.textContent === label)!.click()
  })
  beforeEach(() => {
    vi.stubEnv('TARO_ENV', 'weapp')
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    root = createRoot(container)
    vi.mocked(getReminder).mockResolvedValue(initial)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('仅在用户主动点击后换取登录码，未关注时同时提供原生组件和搜索指引', async () => {
    vi.mocked(Taro.login).mockResolvedValue({ code: 'wx-code', errMsg: 'ok' })
    vi.mocked(updateReminder).mockResolvedValue(waiting)
    await act(async () => root.render(<ReviewReminderView />))
    expect(Taro.login).not.toHaveBeenCalled()
    await act(async () => container.querySelector('button')!.click())
    expect(updateReminder).toHaveBeenCalledWith(true, 'wx-code')
    expect(container.textContent).toContain('原生组件')
    await click('原生组件')
    expect(container.textContent).not.toContain('原生组件')
    expect(container.textContent).toContain('搜索并关注测试号')
    await click('复制服务号名称')
    expect(Taro.setClipboardData).toHaveBeenCalledWith({ data: '测试号' })
    await click('稍后再说')
    expect(container.textContent).not.toContain('复制服务号名称')
    await click('去关注服务号')
    expect(updateReminder).toHaveBeenCalledTimes(1)
    vi.mocked(refreshReminder).mockResolvedValueOnce(waiting)
    await click('我已关注，刷新状态')
    expect(container.textContent).toContain('复制服务号名称')
    vi.mocked(refreshReminder).mockResolvedValue({ ...waiting, following: true })
    await click('我已关注，刷新状态')
    expect(container.textContent).toContain('已开启审核结果提醒')
    expect(container.querySelector('button')).toBeNull()
  })

  it('已关注的玩家开启后直接显示成功，不弹关注提示', async () => {
    vi.mocked(Taro.login).mockResolvedValue({ code: 'wx-code', errMsg: 'ok' })
    vi.mocked(updateReminder).mockResolvedValue({ ...waiting, following: true })
    await act(async () => root.render(<ReviewReminderView />))
    await click('开启审核结果提醒')
    expect(container.textContent).toContain('已开启审核结果提醒')
    expect(container.textContent).not.toContain('复制服务号名称')
  })

  it('账户管理打开提醒时也弹出关注引导，稍后再说不关闭提醒', async () => {
    vi.mocked(Taro.login).mockResolvedValue({ code: 'wx-code', errMsg: 'ok' })
    vi.mocked(updateReminder).mockResolvedValue(waiting)
    await act(async () => root.render(<ReviewReminderView settings />))
    await click('开启')
    expect(container.textContent).toContain('复制服务号名称')
    await click('稍后再说')
    expect(container.textContent).toContain('关闭')
    expect(container.textContent).toContain('去关注服务号')
    expect(updateReminder).toHaveBeenCalledTimes(1)
  })

  it('从服务号返回后更新关注状态，微信暂时不可用仍能关闭', async () => {
    vi.mocked(getReminder).mockResolvedValue(waiting)
    vi.mocked(refreshReminder).mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({ ...waiting, following: true })
    await act(async () => root.render(<ReviewReminderView settings />))
    expect(container.textContent).toContain('关闭')
    expect(container.textContent).not.toContain('搜索并关注')
    await click('去关注服务号')
    expect(container.textContent).toContain('搜索并关注')
    await act(async () => lifecycle.show())
    expect(container.textContent).not.toContain('搜索并关注')
    vi.mocked(updateReminder).mockResolvedValue(initial)
    await act(async () => container.querySelector('button')!.click())
    expect(updateReminder).toHaveBeenCalledWith(false, undefined)
    expect(Taro.login).not.toHaveBeenCalled()
  })

  it('服务号未开放时不询问用户', async () => {
    vi.mocked(getReminder).mockResolvedValue({ ...initial, available: false })
    await act(async () => root.render(<ReviewReminderView />))
    expect(container.textContent).toBe('')
  })
})
