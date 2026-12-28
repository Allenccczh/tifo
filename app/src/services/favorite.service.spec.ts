import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  authState: { token: null as string | null, isGuest: false },
}))

vi.mock('@/utils/request', () => ({ get: mocks.get, post: mocks.post, del: mocks.del }))
vi.mock('@/stores/auth', () => ({ authStore: { getState: () => mocks.authState } }))

import { getFavoriteStatusIfAuthenticated } from './favorite.service'

describe('favorite.service', () => {
  beforeEach(() => {
    mocks.authState = { token: null, isGuest: false }
    mocks.get.mockReset()
  })

  it('returns unfavored without calling API when unauthenticated or guest', async () => {
    await expect(getFavoriteStatusIfAuthenticated('player', 12)).resolves.toEqual({ favorited: false })
    mocks.authState = { token: 'guest-token', isGuest: true }
    await expect(getFavoriteStatusIfAuthenticated('team', 34)).resolves.toEqual({ favorited: false })
    expect(mocks.get).not.toHaveBeenCalled()
  })

  it('queries favorite status when signed in', async () => {
    mocks.authState = { token: 'valid-token', isGuest: false }
    mocks.get.mockResolvedValue({ favorited: true })
    await expect(getFavoriteStatusIfAuthenticated('job', 56)).resolves.toEqual({ favorited: true })
    expect(mocks.get).toHaveBeenCalledWith('/favorites/job/56')
  })
})
