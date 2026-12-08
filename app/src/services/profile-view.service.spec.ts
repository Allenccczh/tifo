import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/request', () => ({ get: vi.fn(), post: vi.fn() }))

import { get, post } from '@/utils/request'
import * as svc from './profile-view.service'

describe('profile-view.service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('recordView posts to /profile-views', async () => {
    await svc.recordView(3, 'team')
    expect(post).toHaveBeenCalledWith('/profile-views', { targetId: 3, targetType: 'team' })
  })

  it('getMyViews hits /profile-views/mine', async () => {
    await svc.getMyViews()
    expect(get).toHaveBeenCalledWith('/profile-views/mine')
  })
})
