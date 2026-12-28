import React, { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Taro from '@tarojs/taro'
import { getActiveAdBanners, recordAdBannerClick } from '@/services/ad-banner.service'
import type { AdBanner } from '@/types'
import HomeBanner, { withContact } from './home-banner'

vi.mock('@tarojs/taro', () => ({
  default: { navigateTo: vi.fn(), setClipboardData: vi.fn() },
  useDidShow: (callback: () => void) => useEffect(() => { callback() }, []),
}))
vi.mock('@/services/ad-banner.service', () => ({
  getActiveAdBanners: vi.fn(), recordAdBannerClick: vi.fn(),
}))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (url: string) => url }))
vi.mock('@tarojs/components', () => ({
  View: 'div',
  Image: ({ mode, ...props }: { mode: string; src: string; onClick: () => void; className: string }) =>
    React.createElement('img', { ...props, 'data-mode': mode }),
}))
let lastSwiperOnChange: ((event: { detail: { current: number } }) => void) | undefined

vi.mock('@nutui/nutui-react-taro', () => ({
  Swiper: Object.assign(
    ({ children, height, onChange }: {
      children: React.ReactNode
      height: string
      onChange?: (event: { detail: { current: number } }) => void
    }) => {
      lastSwiperOnChange = onChange
      return React.createElement('div', { 'data-testid': 'carousel', 'data-height': height, onDoubleClick: () => onChange?.({ detail: { current: 1 } }) }, children)
    },
    { Item: 'div' },
  ),
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('HomeBanner', () => {
  let container: HTMLDivElement
  let root: Root
  const banner: AdBanner = {
    id: 7, imageUrl: '/uploads/banner.png', linkType: 'page',
    linkValue: '/pages/common/introduction/introduction', sortOrder: 0,
    enabled: true, clickCount: 0, createdAt: '2026-09-30',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    lastSwiperOnChange = undefined
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    vi.mocked(recordAdBannerClick).mockResolvedValue({ ok: true })
  })
  afterEach(async () => {
    vi.unstubAllEnvs()
    await act(async () => root.unmount())
    container.remove()
  })

  const render = async (items: AdBanner[]) => {
    vi.mocked(getActiveAdBanners).mockResolvedValue({ items, total: items.length })
    await act(async () => root.render(<HomeBanner />))
  }
  const getAdImages = () => container.querySelectorAll<HTMLImageElement>(`img[src="${banner.imageUrl}"]`)

  it.each([['weapp', '249rpx'], ['h5', '100%']])('fits every slide to the %s banner frame', async (env, height) => {
    vi.stubEnv('TARO_ENV', env)
    const referral = { ...banner, id: 8, imageUrl: '/uploads/reward.png', linkValue: '/pages/common/referral/referral' }
    await render([banner, referral])
    const images = Array.from(container.querySelectorAll('img'))
    expect(images.map(image => image.getAttribute('src'))).toEqual([banner.imageUrl, referral.imageUrl])
    expect(images.every(image => image.dataset.mode === 'aspectFit')).toBe(true)
    expect(container.querySelector('[data-testid="carousel"]')?.getAttribute('data-height')).toBe(height)
    expect(container.querySelectorAll('.home-banner__slide img')).toHaveLength(2)
    const dots = container.querySelectorAll('.home-banner__dot')
    expect(dots).toHaveLength(2)
    expect(dots[0].classList.contains('home-banner__dot--active')).toBe(true)
    await act(async () => {
      container.querySelector('[data-testid="carousel"]')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    })
    expect(container.querySelector('.home-banner__dot--active')).toBe(dots[1])
    await act(async () => images[1].click())
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: referral.linkValue })
    expect(recordAdBannerClick).toHaveBeenCalledWith(referral.id)
  })

  it.each([
    ['page', '/pages/common/introduction/introduction', '/pages/common/introduction/introduction'],
    ['job', '12', '/pages/home/job-detail/detail?id=12'],
    ['team', '34', '/pages/home/team-detail/detail?id=34'],
  ] as const)('navigates a %s banner and records its click', async (linkType, linkValue, url) => {
    await render([{ ...banner, linkType, linkValue }])
    await act(async () => getAdImages()[0].click())
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url })
    expect(recordAdBannerClick).toHaveBeenCalledWith(7)
  })

  it.each([
    ['/pages/common/introduction/about', '/pages/common/introduction/about'],
    ['/pages/common/introduction/manual', '/pages/common/introduction/manual'],
    ['/pages/common/introduction/visibility', '/pages/common/introduction/visibility'],
  ])('opens standalone page link %s', async (linkValue, url) => {
    await render([{ ...banner, linkValue }])
    await act(async () => getAdImages()[0].click())
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url })
  })

  it('does nothing for a banner without a link', async () => {
    await render([{ ...banner, linkType: 'none', linkValue: '' }])
    await act(async () => getAdImages()[0].click())
    expect(Taro.navigateTo).not.toHaveBeenCalled()
  })

  it('keeps external links as clipboard actions', async () => {
    await render([{ ...banner, linkType: 'external', linkValue: 'https://example.com' }])
    await act(async () => getAdImages()[0].click())
    expect(Taro.setClipboardData).toHaveBeenCalledWith({ data: 'https://example.com' })
    expect(Taro.navigateTo).not.toHaveBeenCalled()
  })

  it.each([1, 4])('keeps a display-only banner inert in a set of %i banners', async (count) => {
    const displayOnly: AdBanner = { ...banner, id: 10, linkType: 'none', linkValue: '' }
    await render([...Array.from({ length: count - 1 }, (_, index) => ({ ...banner, id: index + 1 })), displayOnly])
    const images = getAdImages()
    expect(images).toHaveLength(count)
    await act(async () => images[count - 1].click())
    expect(Taro.navigateTo).not.toHaveBeenCalled()
    expect(Taro.setClipboardData).not.toHaveBeenCalled()
    expect(recordAdBannerClick).toHaveBeenCalledWith(10)
  })

  it('still navigates when click tracking fails', async () => {
    vi.mocked(recordAdBannerClick).mockRejectedValue(new Error('offline'))
    await render([banner])
    await act(async () => getAdImages()[0].click())
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: banner.linkValue })
  })

  it('routes each carousel banner to its own introduction page and records its click', async () => {
    const pages = ['about', 'manual', 'visibility']
    await render(pages.map((page, index) => ({
      ...banner, id: 7 + index, linkValue: `/pages/common/introduction/${page}`,
    })))
    const images = getAdImages()
    expect(images).toHaveLength(3)
    expect(images[0].getAttribute('data-mode')).toBe('aspectFit')
    expect(container.querySelector('[data-testid="carousel"]')).not.toBeNull()
    for (let index = 0; index < images.length; index++) {
      await act(async () => images[index].click())
      expect(Taro.navigateTo).toHaveBeenNthCalledWith(index + 1, { url: `/pages/common/introduction/${pages[index]}` })
      expect(recordAdBannerClick).toHaveBeenNthCalledWith(index + 1, 7 + index)
    }
  })

  it('shows a centered bottom dot indicator for multiple banners and tracks active page', async () => {
    const items = Array.from({ length: 5 }, (_, index) => ({ ...banner, id: index + 1 }))
    await render(items)
    const getDots = () => Array.from(container.querySelectorAll('.home-banner__dot'))
    expect(container.querySelector('.home-banner__indicator')).not.toBeNull()
    expect(getDots()).toHaveLength(5)
    expect(getDots().map((dot) => dot.classList.contains('home-banner__dot--active'))).toEqual([
      true, false, false, false, false,
    ])
    await act(async () => lastSwiperOnChange?.({ detail: { current: 2 } }))
    expect(getDots().map((dot) => dot.classList.contains('home-banner__dot--active'))).toEqual([
      false, false, true, false, false,
    ])
  })

  it('hides the dot indicator when only one banner is active', async () => {
    await render([banner])
    expect(container.querySelector('.home-banner__indicator')).toBeNull()
  })

  it('hides the entire banner area when no banners are active', async () => {
    await render([])
    expect(container.childElementCount).toBe(0)
  })

  it('keeps one demo on repeated returns and skips local tracking', async () => {
    vi.stubEnv('TARO_APP_CONTACT_DEMO', '1')
    let items = [banner]
    for (let i = 0; i < 3; i++) items = withContact(items)
    expect(items).toHaveLength(2)
    expect(withContact([{ ...items[1], id: 98 }])).toHaveLength(1)
    await render([banner])
    await act(async () => container.querySelectorAll('img')[1].click())
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: '/pages/common/contact/index' })
    expect(recordAdBannerClick).not.toHaveBeenCalled()
  })

  it('shows the contact card even on a failed initial load', async () => {
    vi.stubEnv('TARO_APP_CONTACT_DEMO', '1')
    vi.mocked(getActiveAdBanners).mockRejectedValueOnce(new Error())
    await act(async () => root.render(<HomeBanner />))
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/assets/contact-banner.jpg')
  })
})
