import { useState } from 'react'
import { useLoad } from '@tarojs/taro'
import { useGuestGuard } from '@/utils/guestGuard'

/**
 * 个人中心一次性列表页通用加载逻辑：
 * items/loaded 状态 + 游客守卫 + useLoad 拉取。
 * reload 供页面在操作后手动刷新；setItems 供页面就地更新（如撤回/删除）。
 * 仅用于「useLoad 中先 checkGuest 再无参拉取列表」且加载体一致的页面。
 */
export function useListPageLoad<T>(serviceFn: () => Promise<{ items: T[] }>) {
  const [items, setItems] = useState<T[]>([])
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()

  const reload = async () => {
    const { items: nextItems } = await serviceFn()
    setItems(nextItems)
    setLoaded(true)
  }

  useLoad(async () => {
    if (await checkGuest()) return
    await reload()
  })

  return { items, setItems, loaded, reload }
}
