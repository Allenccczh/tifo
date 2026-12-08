import Taro from '@tarojs/taro'
import { authStore } from '@/stores/auth'

export function useGuestGuard() {
  const checkGuest = async () => {
    const { isGuest, token } = authStore.getState()

    if (!isGuest && token) {
      return false
    }

    const res = await Taro.showModal({
      title: '提示',
      content: '需要登录才能使用该功能，是否前往登录？',
      confirmText: '前往登录',
      cancelText: '取消',
    })

    if (res.confirm) {
      Taro.reLaunch({ url: '/pages/profile/profile' })
    }

    return true
  }

  return { checkGuest }
}