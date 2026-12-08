import { beforeEach, describe, expect, it, vi } from 'vitest'

const storage = new Map<string, string>()

vi.mock('@tarojs/taro', () => ({
  default: {
    setStorageSync: vi.fn((key: string, value: string) => storage.set(key, value)),
    getStorageSync: vi.fn((key: string) => storage.get(key)),
    removeStorageSync: vi.fn((key: string) => storage.delete(key)),
  },
}))

describe('teamContext', async () => {
  const { getActiveTeamId } = await import('./teamContext')

  beforeEach(() => storage.clear())

  it('migrates the legacy active team id when the new key is absent', () => {
    storage.set('cuji_active_team_id', '42')

    expect(getActiveTeamId()).toBe(42)
    expect(storage.get('tifo_active_team_id')).toBe('42')
    expect(storage.has('cuji_active_team_id')).toBe(false)
  })

  it('does not migrate invalid legacy team ids', () => {
    storage.set('cuji_active_team_id', 'not-an-id')

    expect(getActiveTeamId()).toBeUndefined()
    expect(storage.has('tifo_active_team_id')).toBe(false)
  })
})
