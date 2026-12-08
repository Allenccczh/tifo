import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TacticalRole } from '@/types'

const getMock = vi.fn()

vi.mock('@/utils/request', () => ({
  get: getMock,
}))

describe('dict.service', async () => {
  const { clearDictCache, getTacticalRoles } = await import('./dict.service')

  beforeEach(() => {
    clearDictCache()
    getMock.mockReset()
  })

  it('returns tactical roles unchanged when the API already returns an array', async () => {
    const roles: TacticalRole[] = [
      { id: 1, name: '影锋', groupName: '前场', enabled: true, sortOrder: 1 },
      { id: 2, name: '边锋', groupName: '前场', enabled: true, sortOrder: 2 },
    ]
    getMock.mockResolvedValue(roles)

    await expect(getTacticalRoles()).resolves.toEqual(roles)
    expect(getMock).toHaveBeenCalledWith('/dict/tactical-roles')
  })

  it('flattens grouped tactical role responses into an array', async () => {
    getMock.mockResolvedValue({
      前场: [
        { id: 1, name: '影锋', groupName: '前场', enabled: true, sortOrder: 1 },
      ],
      中场: [
        { id: 2, name: '前腰', groupName: '中场', enabled: true, sortOrder: 2 },
        { id: 3, name: '后腰', groupName: '中场', enabled: true, sortOrder: 3 },
      ],
    })

    await expect(getTacticalRoles()).resolves.toEqual([
      { id: 1, name: '影锋', groupName: '前场', enabled: true, sortOrder: 1 },
      { id: 2, name: '前腰', groupName: '中场', enabled: true, sortOrder: 2 },
      { id: 3, name: '后腰', groupName: '中场', enabled: true, sortOrder: 3 },
    ])
  })
})