import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/request', () => ({ get: vi.fn(), post: vi.fn() }))

import { get, post } from '@/utils/request'
import * as svc from './ad-banner.service'

describe('ad-banner.service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getActiveAdBanners hits /ad-banners', async () => {
    await svc.getActiveAdBanners()
    expect(get).toHaveBeenCalledWith('/ad-banners')
  })

  it('recordAdBannerClick posts to /ad-banners/:id/click', async () => {
    await svc.recordAdBannerClick(9)
    expect(post).toHaveBeenCalledWith('/ad-banners/9/click')
  })
})
