import { useState } from 'react'
import Taro from '@tarojs/taro'
import { removeFavorite, saveFavorite } from '@/services/favorite.service'
import { getErrorMessage } from '@/utils/error'
import type { FavoriteTargetType } from '@/types'

/**
 * 收藏切换逻辑（详情页通用）。
 * 初始收藏状态仍由页面在自身的数据加载流程里通过 setFavorited 写入，
 * 以保留各页面原有的请求批处理与游客守卫顺序。
 */
export function useFavorite(targetType: FavoriteTargetType) {
  const [favorited, setFavorited] = useState(false)

  const handleFavorite = async (targetId: number) => {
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
