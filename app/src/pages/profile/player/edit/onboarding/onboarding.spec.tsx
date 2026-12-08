import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  getMyPlayer: vi.fn(), patchMyPlayer: vi.fn(), submit: vi.fn(), showToast: vi.fn(), redirectTo: vi.fn(),
  router: { path: '/pages/profile/player/edit/onboarding/onboarding', params: {} as Record<string, string> },
  scroll: { current: undefined as ((event: { detail: { scrollTop: number; scrollHeight: number } }) => void) | undefined },
  tops: [40, 640, 1240, 1840, 2440],
}))
vi.mock('@tarojs/taro', () => ({
  default: {
    showToast: mocks.showToast, redirectTo: mocks.redirectTo, showLoading: vi.fn(), hideLoading: vi.fn(),
    nextTick: (callback: () => void) => callback(),
    createSelectorQuery: () => {
      const query = {
        select: () => query, selectAll: () => query, boundingClientRect: () => query,
        exec: (callback: (rects: unknown[]) => void) => callback([{ top: 40, height: 400 }, mocks.tops.map((top) => ({ top }))]),
      }
      return query
    },
  },
  useRouter: () => mocks.router, useResize: vi.fn(),
}))
vi.mock('@tarojs/components', () => ({
  View: 'div', Text: 'span',
  ScrollView: ({ children, onScroll, scrollIntoView, id }: any) => {
    mocks.scroll.current = onScroll
    return React.createElement('div', { id, 'data-scroll-target': scrollIntoView }, children)
  },
}))
vi.mock('@nutui/nutui-react-taro', async () => {
  const React = await import('react')
  const Tabs = ({ value, onClick, children }: any) => React.createElement('nav', null,
    React.Children.map(children, (child: any) => React.createElement('button', { 'data-tab': child.props.value, 'aria-selected': value === child.props.value, onClick: () => onClick(child.props.value) }, child.props.title)))
  Tabs.TabPane = () => null
  return {
    Tabs,
    Button: ({ onClick, children, disabled }: any) => React.createElement('button', { onClick, disabled }, children),
    Form: React.forwardRef(({ initialValues, onFinish, children }: any, ref) => {
      React.useImperativeHandle(ref, () => ({ submit: () => onFinish(initialValues) }))
      return React.createElement('form', null, children)
    }),
  }
})
vi.mock('@/services/player.service', () => ({ getMyPlayer: mocks.getMyPlayer, patchMyPlayer: mocks.patchMyPlayer, submitPlayerForReview: mocks.submit }))
vi.mock('@/services/dict.service', () => ({ getPositions: async () => [], getTacticalRoles: async () => [] }))
vi.mock('@/components/brand-loading/brand-loading', () => ({ default: () => React.createElement('div', null, 'loading') }))
vi.mock('../basic/basic-content', () => ({ default: () => React.createElement('span', null, '基础内容') }))
vi.mock('../position/position-content', () => ({ default: () => React.createElement('span', null, '位置内容') }))
vi.mock('../career/career-content', () => ({ default: () => React.createElement('span', null, '经历内容') }))
vi.mock('../highlights/highlights-content', () => ({ default: () => React.createElement('span', null, '高光内容') }))
vi.mock('../location/location-content', () => ({ default: () => React.createElement('span', null, '教育地区内容') }))

describe('unified player editor', async () => {
  const { default: PlayerOnboardingPage } = await import('./onboarding')
  const profile = { realName: '测试球员', birthDate: '2000-01-02', matchTypes: ['11人制'], positions: [{ positionId: 1 }], hukouProvince: '北京', careers: [], proHighlights: ['高光内容'] }
  let root: Root
  let container: HTMLDivElement

  beforeEach(() => {
    vi.useFakeTimers()
    mocks.router.path = '/pages/profile/player/edit/onboarding/onboarding'
    mocks.router.params = {}
    mocks.tops = [40, 640, 1240, 1840, 2440]
    mocks.getMyPlayer.mockReset().mockResolvedValue(profile)
    mocks.patchMyPlayer.mockReset().mockResolvedValue(profile)
    mocks.submit.mockReset().mockResolvedValue(undefined)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  it('saves rejected changes and submits them for review without exposing takedown state', async () => {
    mocks.getMyPlayer.mockResolvedValue({ ...profile, auditStatus: 2, rejectReason: '请补充经历' })
    mocks.patchMyPlayer.mockResolvedValue({ ...profile, auditStatus: 2, rejectReason: '请补充经历' })
    await act(async () => { root.render(React.createElement(PlayerOnboardingPage)) })
    await act(async () => button('保存并提交审核').click())
    expect(mocks.patchMyPlayer).toHaveBeenCalledOnce()
    expect(mocks.submit).toHaveBeenCalledOnce()
    expect(mocks.redirectTo).toHaveBeenCalledWith({ url: '/pages/profile/player/result/result' })
    expect(container.textContent).not.toContain('下架')
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
  })

  async function render() { await act(async () => root.render(React.createElement(PlayerOnboardingPage))) }
  function button(text: string) { return Array.from(container.querySelectorAll('button')).find((item) => item.textContent === text)! }

  it('loads the rejected profile reason above the editing tabs', async () => {
    mocks.getMyPlayer.mockResolvedValue({ ...profile, auditStatus: 2, rejectReason: '请补充经历' })
    await render()
    expect(container.querySelector('.audit-rejection-notice')?.textContent).toContain('请补充经历')
    expect(container.querySelector('.onboarding')?.firstElementChild?.className).toBe('audit-rejection-notice')
  })

  it('keeps all sections mounted in one form with one submit button', async () => {
    await render()
    expect(container.querySelectorAll('form')).toHaveLength(1)
    expect(container.querySelectorAll('.onboarding__section')).toHaveLength(5)
    expect(button('保存并提交审核')).toBeDefined()
    act(() => button('高光').click())
    expect(container.querySelectorAll('.onboarding__section')).toHaveLength(5)
    expect(container.querySelector('[data-scroll-target]')?.getAttribute('data-scroll-target')).toMatch(/-highlights$/)
    expect(mocks.getMyPlayer).toHaveBeenCalledOnce()
  })

  it('follows manual scrolling and selects the last section at the bottom', async () => {
    await render()
    await act(async () => vi.advanceTimersByTimeAsync(600))
    mocks.tops = [-1160, -560, 40, 640, 1240]
    act(() => mocks.scroll.current?.({ detail: { scrollTop: 1200, scrollHeight: 3500 } }))
    await act(async () => vi.advanceTimersByTimeAsync(200))
    expect(container.querySelector('[aria-selected=true]')?.textContent).toBe('经历')
    act(() => mocks.scroll.current?.({ detail: { scrollTop: 3100, scrollHeight: 3500 } }))
    await act(async () => vi.advanceTimersByTimeAsync(200))
    expect(container.querySelector('[aria-selected=true]')?.textContent).toBe('教育地区')
  })

  it.each(['query', 'legacy'])('opens the requested section through a %s link', async (source) => {
    if (source === 'query') mocks.router.params = { tab: 'highlights' }
    else mocks.router.path = '/pages/profile/player/edit/highlights/highlights'
    await render()
    expect(container.querySelector('[data-scroll-target]')?.getAttribute('data-scroll-target')).toMatch(/-highlights$/)
  })

  it('saves once before review and prevents duplicate submission while saving', async () => {
    let finish!: () => void
    mocks.patchMyPlayer.mockImplementation(() => new Promise((resolve) => { finish = () => resolve(profile) }))
    await render()
    act(() => { button('保存并提交审核').click(); button('保存并提交审核').click() })
    expect(mocks.patchMyPlayer).toHaveBeenCalledOnce()
    expect(mocks.submit).not.toHaveBeenCalled()
    expect(button('保存并提交审核').disabled).toBe(true)
    await act(async () => finish())
    expect(mocks.submit).toHaveBeenCalledOnce()
    expect(mocks.redirectTo).toHaveBeenCalledWith({ url: '/pages/profile/player/result/result' })
    act(() => button('保存并提交审核').click())
    expect(mocks.patchMyPlayer).toHaveBeenCalledOnce()
  })

  it.each(['save', 'review'])('keeps the form and supports retry after a %s failure', async (stage) => {
    if (stage === 'save') mocks.patchMyPlayer.mockRejectedValueOnce(new Error('保存失败'))
    else mocks.submit.mockRejectedValueOnce(new Error('网络异常'))
    await render()
    await act(async () => button('保存并提交审核').click())
    expect(mocks.redirectTo).not.toHaveBeenCalled()
    if (stage === 'save') expect(mocks.submit).not.toHaveBeenCalled()
    else expect(mocks.showToast).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringContaining('资料已保存，提交审核失败') }))
    expect(container.querySelectorAll('.onboarding__section')).toHaveLength(5)
    await act(async () => button('保存并提交审核').click())
    expect(mocks.redirectTo).toHaveBeenCalledOnce()
  })

  it('locates missing position information without sending a request', async () => {
    mocks.getMyPlayer.mockResolvedValue({ ...profile, positions: [] })
    await render()
    await act(async () => button('保存并提交审核').click())
    expect(mocks.patchMyPlayer).not.toHaveBeenCalled()
    expect(mocks.submit).not.toHaveBeenCalled()
    expect(container.querySelector('[data-scroll-target]')?.getAttribute('data-scroll-target')).toMatch(/-position$/)
  })

  it('blocks submission after loading fails and retries the complete load', async () => {
    mocks.getMyPlayer.mockRejectedValueOnce(new Error('加载失败'))
    await render()
    expect(container.querySelector('form')).toBeNull()
    expect(button('重试')).toBeDefined()
    await act(async () => button('重试').click())
    expect(mocks.getMyPlayer).toHaveBeenCalledTimes(2)
    expect(container.querySelectorAll('.onboarding__section')).toHaveLength(5)
  })
})
