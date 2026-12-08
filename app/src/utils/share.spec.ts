import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSetting = vi.fn()
const authorize = vi.fn()
const openSetting = vi.fn()
const showModal = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    getSetting,
    authorize,
    openSetting,
    showModal,
  },
}))

const SCOPE = 'scope.writePhotosAlbum'

describe('ensureAlbumScope', async () => {
  const { ensureAlbumScope } = await import('./share')

  beforeEach(() => {
    getSetting.mockReset()
    authorize.mockReset()
    openSetting.mockReset()
    showModal.mockReset()
  })

  it('returns true without prompting when the scope is already granted', async () => {
    getSetting.mockResolvedValue({ authSetting: { [SCOPE]: true } })

    await expect(ensureAlbumScope()).resolves.toBe(true)
    expect(authorize).not.toHaveBeenCalled()
    expect(showModal).not.toHaveBeenCalled()
  })

  it('requests authorization when the scope has never been asked', async () => {
    getSetting.mockResolvedValue({ authSetting: {} })
    authorize.mockResolvedValue({})

    await expect(ensureAlbumScope()).resolves.toBe(true)
    expect(authorize).toHaveBeenCalledWith({ scope: SCOPE })
    expect(showModal).not.toHaveBeenCalled()
  })

  it('guides to settings (no authorize) and returns true when re-enabled after a prior denial', async () => {
    getSetting.mockResolvedValue({ authSetting: { [SCOPE]: false } })
    showModal.mockResolvedValue({ confirm: true })
    openSetting.mockResolvedValue({ authSetting: { [SCOPE]: true } })

    await expect(ensureAlbumScope()).resolves.toBe(true)
    expect(authorize).not.toHaveBeenCalled()
    expect(openSetting).toHaveBeenCalled()
  })

  it('returns false when the user dismisses the settings guide', async () => {
    getSetting.mockResolvedValue({ authSetting: { [SCOPE]: false } })
    showModal.mockResolvedValue({ confirm: false })

    await expect(ensureAlbumScope()).resolves.toBe(false)
    expect(openSetting).not.toHaveBeenCalled()
  })

  it('falls back to the settings guide when authorize is rejected', async () => {
    getSetting.mockResolvedValue({ authSetting: {} })
    authorize.mockRejectedValue({ errMsg: 'authorize:fail auth deny' })
    showModal.mockResolvedValue({ confirm: true })
    openSetting.mockResolvedValue({ authSetting: { [SCOPE]: true } })

    await expect(ensureAlbumScope()).resolves.toBe(true)
    expect(openSetting).toHaveBeenCalled()
  })
})

describe('isUserCancel', async () => {
  const { isUserCancel } = await import('./share')

  it('detects user-cancelled errors and ignores real failures', () => {
    expect(isUserCancel({ errMsg: 'showShareImageMenu:fail cancel' })).toBe(true)
    expect(isUserCancel({ errMsg: 'saveImageToPhotosAlbum:fail auth deny' })).toBe(false)
    expect(isUserCancel(new Error('boom'))).toBe(false)
    expect(isUserCancel(null)).toBe(false)
    expect(isUserCancel(undefined)).toBe(false)
  })
})
