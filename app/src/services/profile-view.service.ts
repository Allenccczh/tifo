import { authStore } from '@/stores/auth'
import { get, post, put, del } from '@/utils/request'
import type { ProfileViewsResponse, ProfileViewSettings } from '@/types'

export function recordView(targetId: number, targetType: 'player' | 'team') {
  return post<{ ok: boolean }>('/profile-views', { targetId, targetType })
}

export function recordViewIfAuthenticated(targetId: number, targetType: 'player' | 'team') {
  const { token, isGuest } = authStore.getState()
  return token && !isGuest ? recordView(targetId, targetType) : Promise.resolve()
}

export function getMyViews(): Promise<ProfileViewsResponse> {
  return get<ProfileViewsResponse>('/profile-views/mine')
}

export function clearMyViews(): Promise<{ ok: boolean; deleted: number }> {
  return del<{ ok: boolean; deleted: number }>('/profile-views/mine')
}

export function getProfileViewsUnreadCount(): Promise<{ count: number }> {
  return get<{ count: number }>('/profile-views/unread-count')
}

export function getViewSettings(): Promise<ProfileViewSettings> {
  return get<ProfileViewSettings>('/profile-views/settings')
}

export function updateViewSettings(incognito: boolean): Promise<ProfileViewSettings> {
  return put<ProfileViewSettings>('/profile-views/settings', { incognito })
}
