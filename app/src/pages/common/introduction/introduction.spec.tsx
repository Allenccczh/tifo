import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AboutPage from './about'
import ManualPage from './manual'
import VisibilityPage from './visibility'
import IntroductionPage from './introduction'

vi.mock('@/components/brand-logo/brand-logo', () => ({ default: () => null }))
vi.mock('@tarojs/components', () => ({
  View: 'div',
  Text: 'span',
  Image: ({ mode, ...props }: { mode: string; src: string; className: string }) => React.createElement('img', props),
  ScrollView: ({ scrollY, ...props }: { scrollY: boolean; children: React.ReactNode; className: string }) => React.createElement('div', props),
  Swiper: ({ current, onChange, ...props }: { current: number; onChange: unknown; children: React.ReactNode; className: string }) =>
    React.createElement('div', { ...props, 'data-current': current }),
  SwiperItem: 'section',
}))
vi.mock('@nutui/nutui-react-taro', () => ({
  Button: ({ size, fill, ...props }: { size: string; fill: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) =>
    React.createElement('button', props),
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('Introduction pages', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  it.each([
    [AboutPage, '我们是谁', '我们是找踢 Find Team。'],
    [ManualPage, '使用手册', '一、球员用户'],
    [VisibilityPage, '让更多人看见你', '一张状态图，让你的足球信息更容易被看见'],
  ] as const)('renders only the content selected by its standalone route: %s', async (Page, title, content) => {
    await act(async () => root.render(<Page />))
    const titles = container.querySelectorAll('.introduction__title')
    expect(titles).toHaveLength(1)
    expect(titles[0].textContent).toBe(title)
    expect(container.textContent).toContain(content)
    expect(container.querySelector('button')).toBeNull()
    expect(container.querySelector('[data-current]')).toBeNull()
  })

  it('preserves all three panels and paging at the legacy route', async () => {
    await act(async () => root.render(<IntroductionPage />))
    expect(container.querySelectorAll('.introduction__title')).toHaveLength(3)
    const [previous, next] = Array.from(container.querySelectorAll('button'))
    expect(previous.disabled).toBe(true)
    await act(async () => next.click())
    expect(container.querySelector('[data-current]')?.getAttribute('data-current')).toBe('1')
    expect(container.querySelector('.introduction__count')?.textContent).toBe('02 / 03')
    await act(async () => previous.click())
    expect(container.querySelector('[data-current]')?.getAttribute('data-current')).toBe('0')
  })
})
