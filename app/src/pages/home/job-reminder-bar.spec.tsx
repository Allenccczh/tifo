import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

vi.mock('@tarojs/components', () => ({ View: 'div', Text: 'span' }))
vi.mock('@tarojs/taro', () => ({
  default: { getStorageSync: vi.fn(), showToast: vi.fn() },
  useDidShow: vi.fn(),
}))
vi.mock('@nutui/nutui-react-taro', () => ({
  Button: ({ children, onClick }: { children: ReactNode; onClick: () => void }) =>
    <button onClick={onClick}>{children}</button>,
  Popup: ({ children, visible }: { children: ReactNode; visible: boolean }) => visible ? <div>{children}</div> : null,
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (state: object) => unknown) =>
    selector({ userId: 1, token: 'test', roles: ['player'], userType: 1, isGuest: false }),
}))
vi.mock('@/services/job-reminder.service', () => ({
  getJobReminder: vi.fn(),
  updateJobReminder: vi.fn(),
  cancelJobReminder: vi.fn(),
  recordJobReminder: vi.fn(),
}))

it('retains saved reminder geography when updating the other browse conditions', async () => {
  vi.stubEnv('TARO_ENV', 'weapp')
  const { default: JobReminderBar } = await import('./job-reminder-bar')
  const { getJobReminder, updateJobReminder } = await import('@/services/job-reminder.service')
  const status = {
    mode: 'wechat' as const, templateId: 'template', available: true, sending: false,
    filters: { province: '广东省', city: '深圳市', keyword: '中场' },
  }
  vi.mocked(getJobReminder).mockResolvedValue(status)
  vi.mocked(updateJobReminder).mockResolvedValue(status)
  const container = document.createElement('div')
  const root = createRoot(container)

  try {
    await act(async () => root.render(<JobReminderBar filters={{ keyword: '前锋' }} positions={[]} />))
    for (const label of ['查看条件', '更新为当前筛选', '确认更新']) {
      const button = Array.from(container.querySelectorAll('button')).find(item => item.textContent === label)
      expect(button, label).toBeDefined()
      await act(async () => button!.click())
    }
    expect(updateJobReminder).toHaveBeenCalledWith({ keyword: '前锋', province: '广东省', city: '深圳市' })
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllEnvs()
  }
})
