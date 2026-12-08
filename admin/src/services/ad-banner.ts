import request from './request'
import type { PaginatedResult } from '@/types/api'
import type { AdBanner } from '@/types/ad-banner'

export function getAdBanners(): Promise<PaginatedResult<AdBanner>> {
  return request.get('/admin/ad-banners')
}

export function getAdBannerDetail(id: number): Promise<AdBanner> {
  return request.get(`/admin/ad-banners/${id}`)
}

export function createAdBanner(data: Record<string, any>) {
  return request.post('/admin/ad-banners', data)
}

export function editAdBanner(id: number, data: Record<string, any>) {
  return request.put(`/admin/ad-banners/${id}`, data)
}

export function deleteAdBanner(id: number) {
  return request.delete(`/admin/ad-banners/${id}`)
}
