import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const showToast = vi.fn()
const onNeed = vi.fn()
const openContract = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    showToast,
    onNeedPrivacyAuthorization: onNeed,
    openPrivacyContract: openContract,
  },
}))

async function loadWith(env: string) {
  vi.resetModules()
  vi.stubEnv('TARO_ENV', env)
  return import('./privacy')
}

describe('utils/privacy', () => {
  beforeEach(() => {
    showToast.mockClear()
    onNeed.mockClear()
    openContract.mockClear()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe('on weapp', () => {
    it('reports support and forwards the need-authorization listener', async () => {
      const privacy = await loadWith('weapp')
      expect(privacy.supportsPrivacyCheck()).toBe(true)

      const listener = vi.fn()
      privacy.onNeedPrivacyAuthorization(listener)
      expect(onNeed).toHaveBeenCalledWith(listener)
    })

    it('opens the privacy contract', async () => {
      const privacy = await loadWith('weapp')
      privacy.openPrivacyContract()
      expect(openContract).toHaveBeenCalledTimes(1)
    })
  })

  describe('on non-weapp (h5)', () => {
    it('reports no support and degrades to no-ops', async () => {
      const privacy = await loadWith('h5')
      expect(privacy.supportsPrivacyCheck()).toBe(false)

      privacy.onNeedPrivacyAuthorization(vi.fn())
      expect(onNeed).not.toHaveBeenCalled()

      privacy.openPrivacyContract()
      expect(openContract).not.toHaveBeenCalled()
    })
  })
})
