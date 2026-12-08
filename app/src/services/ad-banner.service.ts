import { get, post } from '@/utils/request'
import type { AdBanner, ListResult } from '@/types'

export function getActiveAdBanners(): Promise<ListResult<AdBanner>> {
  return get('/ad-banners')
}

export function recordAdBannerClick(id: number): Promise<{ ok: boolean }> {
  return post(`/ad-banners/${id}/click`)
}
