import { beforeEach, describe, expect, it, vi } from 'vitest'

const showModal = vi.fn()
const reLaunch = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    showModal,
    reLaunch,
  },
}))

describe('useGuestGuard', async () => {
  const { authStore } = await import('@/stores/auth')
  const { useGuestGuard } = await import('./guestGuard')

  beforeEach(() => {
    showModal.mockReset()
    reLaunch.mockReset()
    authStore.getState().clearAuth()
  })

  it('returns false for authenticated non-guest users', async () => {
    authStore.getState().setAuth({ token: 'token', userId: 1, userType: 1 })

    const { checkGuest } = useGuestGuard()

    await expect(checkGuest()).resolves.toBe(false)
    expect(showModal).not.toHaveBeenCalled()
    expect(reLaunch).not.toHaveBeenCalled()
  })

  it('prompts guest users and redirects on confirm', async () => {
    authStore.getState().setAuth({ token: null, userId: null, userType: 0, isGuest: true })
    showModal.mockResolvedValue({ confirm: true, cancel: false })

    const { checkGuest } = useGuestGuard()

    await expect(checkGuest()).resolves.toBe(true)
    expect(showModal).toHaveBeenCalledWith({
      title: '提示',
      content: '需要登录才能使用该功能，是否前往登录？',
      confirmText: '前往登录',
      cancelText: '取消',
    })
    expect(reLaunch).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
  })

  it('prompts anonymous users without token and does not redirect on cancel', async () => {
    showModal.mockResolvedValue({ confirm: false, cancel: true })

    const { checkGuest } = useGuestGuard()

    await expect(checkGuest()).resolves.toBe(true)
    expect(showModal).toHaveBeenCalled()
    expect(reLaunch).not.toHaveBeenCalled()
  })
})