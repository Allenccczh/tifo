import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const mocks = vi.hoisted(() => ({
  getMyTeam: vi.fn(), saveMyTeam: vi.fn(), submitTeamForReview: vi.fn(),
  refreshAuth: vi.fn(), activateRole: vi.fn(), redirectTo: vi.fn(), showToast: vi.fn(),
}))
vi.mock('@/services/team.service', () => mocks)
vi.mock('@/stores/auth', () => ({ useAuthStore: (selector: (state: unknown) => unknown) => selector(mocks) }))
vi.mock('@tarojs/taro', () => ({
  default: { redirectTo: mocks.redirectTo, showToast: mocks.showToast, showLoading: vi.fn(), hideLoading: vi.fn(), getStorageSync: vi.fn(), setStorageSync: vi.fn(), removeStorageSync: vi.fn() },
  useLoad: (callback: () => void) => React.useEffect(() => { callback() }, []),
}))
vi.mock('@tarojs/components', () => ({ View: 'div', Text: 'span', ScrollView: 'div' }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (value: string) => value, toServerRelativeFileUrl: (value: string) => value }))
vi.mock('@/utils/guestGuard', () => ({ useGuestGuard: () => ({ checkGuest: async () => false }) }))
vi.mock('@/services/file.service', () => ({ uploadFile: vi.fn() }))
vi.mock('@/components/brand-loading/brand-loading', () => ({ default: () => null }))
vi.mock('@/components/location-picker/location-picker', () => ({ default: ({ children }: { children: React.ReactNode }) => children }))
vi.mock('@/components/upload-hint/upload-hint', () => ({ default: () => null }))
vi.mock('@nutui/nutui-react-taro', () => ({
  Form: Object.assign(React.forwardRef(({ children, footer, onFinish }: { children: React.ReactNode; footer: React.ReactNode; onFinish: (values: unknown) => void }, ref) => {
    React.useImperativeHandle(ref, () => ({ submit: () => onFinish({ teamName: '测试球队', description: '补充经历' }) }))
    return React.createElement('div', null, children, footer)
  }), { Item: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => React.createElement('div', { onClick }, children) }),
  Popup: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => visible ? children : null,
  Radio: ({ children, onChange }: { children: React.ReactNode; onChange: () => void }) => React.createElement('button', { onClick: onChange }, children),
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled: boolean }) => React.createElement('button', { onClick, disabled }, children),
  Input: () => null, Uploader: () => null, TextArea: () => null,
}))

describe('team save and submit review', async () => {
  const { default: TeamFormPage } = await import('./form')
  let root: Root
  let container: HTMLDivElement
  const profile = { id: 7, teamName: '测试球队', auditStatus: 2, rejectReason: '请补充经历', registrationTypes: [] }
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.getMyTeam.mockResolvedValue(profile)
    mocks.saveMyTeam.mockResolvedValue(profile)
    mocks.submitTeamForReview.mockResolvedValue(undefined)
    mocks.refreshAuth.mockResolvedValue(undefined)
    mocks.activateRole.mockResolvedValue(undefined)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(async () => { await act(async () => root.unmount()); container.remove() })
  const render = async () => { await act(async () => root.render(React.createElement(TeamFormPage))) }
  const button = () => Array.from(container.querySelectorAll('button')).find(element => element.textContent === '保存并提交审核')!
  const click = (selector: string, text: string) => act(() => {
    Array.from(container.querySelectorAll<HTMLElement>(selector)).find(item => item.textContent === text)!.click()
  })

  it.each(['北京市', '朝阳区'])('restores legacy municipality city %s as 全市', async locationCity => {
    mocks.getMyTeam.mockResolvedValue({ ...profile, locationProvince: '北京市', locationCity })
    await render()
    click('div', '北京市（全市）')
    click('button', '确定')
    await act(async () => button().click())
    expect(mocks.saveMyTeam).toHaveBeenCalledWith(expect.objectContaining({ locationProvince: '北京市', locationCity: '' }))
  })

  it.each([
    ['全国', '全国', '全国'],
    ['广东省', '全省', '广东省（全省）'],
    ['北京市', '全市', '北京市（全市）'],
  ])('clears the previous city when saving %s', async (province, option, label) => {
    mocks.getMyTeam.mockResolvedValue({ ...profile, locationProvince: '广东省', locationCity: '广州市' })
    await render()
    click('div', '广东省 广州市')
    click('.player-region-filter__province', province)
    click('button', option)
    click('button', '确定')
    expect(container.textContent).toContain(label)
    await act(async () => button().click())
    expect(mocks.saveMyTeam).toHaveBeenCalledWith(expect.objectContaining({ locationProvince: province, locationCity: '' }))
  })

  it('saves before submitting and navigates only after both succeed', async () => {
    await render()
    expect(container.textContent).toContain('驳回原因：请补充经历')
    expect(button().textContent).toBe('保存并提交审核')
    await act(async () => button().click())
    expect(mocks.saveMyTeam).toHaveBeenCalledWith(expect.objectContaining({ teamName: '测试球队', description: '补充经历' }))
    expect(mocks.saveMyTeam.mock.invocationCallOrder[0]).toBeLessThan(mocks.submitTeamForReview.mock.invocationCallOrder[0])
    expect(mocks.redirectTo).toHaveBeenCalledWith({ url: '/pages/profile/team/result/result' })
  })

  it('does not submit when saving fails and allows retry', async () => {
    mocks.saveMyTeam.mockRejectedValueOnce(new Error('保存失败'))
    await render()
    await act(async () => button().click())
    expect(mocks.submitTeamForReview).not.toHaveBeenCalled()
    expect(mocks.redirectTo).not.toHaveBeenCalled()
    expect(button().disabled).toBe(false)
    await act(async () => button().click())
    expect(mocks.submitTeamForReview).toHaveBeenCalledOnce()
  })

  it('keeps the saved profile on submit failure and does not repeat role creation on retry', async () => {
    mocks.getMyTeam.mockRejectedValueOnce(Object.assign(new Error('not found'), { statusCode: 404 }))
    mocks.submitTeamForReview.mockRejectedValueOnce(new Error('网络失败'))
    await render()
    await act(async () => button().click())
    expect(mocks.showToast).toHaveBeenCalledWith({ title: '资料已保存，提交审核失败：网络失败', icon: 'none' })
    expect(mocks.redirectTo).not.toHaveBeenCalled()
    expect(button().disabled).toBe(false)
    await act(async () => button().click())
    expect(mocks.saveMyTeam).toHaveBeenCalledTimes(2)
    expect(mocks.activateRole).toHaveBeenCalledOnce()
    expect(mocks.redirectTo).toHaveBeenCalledOnce()
  })

  it('blocks repeat submissions while saving', async () => {
    let finish!: (value: typeof profile) => void
    mocks.saveMyTeam.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    await render()
    await act(async () => { button().click(); button().click() })
    expect(mocks.saveMyTeam).toHaveBeenCalledOnce()
    expect(mocks.submitTeamForReview).not.toHaveBeenCalled()
    expect(button().disabled).toBe(true)
    await act(async () => finish(profile))
    expect(mocks.submitTeamForReview).toHaveBeenCalledOnce()
  })

  it('blocks editing after an initial read failure and reloads existing data before enabling submit', async () => {
    mocks.getMyTeam.mockRejectedValueOnce(Object.assign(new Error('球队资料暂时无法读取'), { statusCode: 503 }))
    await render()
    expect(container.textContent).toContain('球队资料暂时无法读取')
    expect(button()).toBeUndefined()
    expect(mocks.saveMyTeam).not.toHaveBeenCalled()
    const retry = Array.from(container.querySelectorAll('button')).find(element => element.textContent === '重新加载')!
    await act(async () => retry.click())
    expect(container.textContent).toContain('驳回原因：请补充经历')
    expect(button()).toBeDefined()
    await act(async () => button().click())
    expect(mocks.activateRole).not.toHaveBeenCalled()
    expect(mocks.saveMyTeam).toHaveBeenCalledOnce()
  })
})
