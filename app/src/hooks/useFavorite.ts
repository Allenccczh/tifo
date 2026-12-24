import { useState } from 'react'
import Taro from '@tarojs/taro'
import { removeFavorite, saveFavorite } from '@/services/favorite.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { getErrorMessage } from '@/utils/error'
import type { FavoriteTargetType } from '@/types'

/**
 * 收藏切换逻辑（详情页通用）。
 * 初始收藏状态由页面通过 getFavoriteStatusIfAuthenticated 写入；
 * 触发收藏/取消收藏时先经游客守卫引导登录。
 */
export function useFavorite(targetType: FavoriteTargetType) {
  const [favorited, setFavorited] = useState(false)
  const { checkGuest } = useGuestGuard()

  const handleFavorite = async (targetId: number) => {
    if (await checkGuest()) return
    try {
      if (favorited) await removeFavorite(targetType, targetId)
      else await saveFavorite(targetType, targetId)
      setFavorited(!favorited)
      Taro.showToast({ title: favorited ? '已取消收藏' : '已收藏', icon: 'success' })
    } catch (err) {
      Taro.showToast({ title: getErrorMessage(err, '操作失败'), icon: 'none' })
    }
  }

  return { favorited, setFavorited, handleFavorite }
}
