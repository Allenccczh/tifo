import { del, get, post } from '@/utils/request'
import type { FavoriteItem, FavoriteTargetType, ListResult } from '@/types'

export function getMyFavorites() {
  return get<ListResult<FavoriteItem>>('/favorites/mine')
}

export function getFavoriteStatus(targetType: FavoriteTargetType, targetId: number) {
  return get<{ favorited: boolean }>(`/favorites/${targetType}/${targetId}`)
}

export function saveFavorite(targetType: FavoriteTargetType, targetId: number) {
  return post<FavoriteItem>('/favorites', { targetType, targetId })
}

export function removeFavorite(targetType: FavoriteTargetType, targetId: number) {
  return del<{ ok: boolean }>(`/favorites/${targetType}/${targetId}`)
}
