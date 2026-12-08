import { beforeEach, describe, expect, it, vi } from 'vitest'

const storage = new Map<string, string>()

vi.mock('@tarojs/taro', () => ({
  default: {
    setStorageSync: vi.fn((key: string, value: string) => storage.set(key, value)),
    getStorageSync: vi.fn((key: string) => storage.get(key)),
    removeStorageSync: vi.fn((key: string) => storage.delete(key)),
  },
}))

describe('status card field storage', async () => {
  const { DEFAULT_FIELDS, DEFAULT_TEAM_FIELDS, readStatusCardFields, readTeamStatusCardFields } = await import('./field-storage')

  beforeEach(() => storage.clear())

  it('migrates validated legacy fields when the new key is absent', () => {
    storage.set('cuji_status_card_fields', JSON.stringify({ metrics: false, tactics: false }))

    expect(readStatusCardFields()).toEqual({ ...DEFAULT_FIELDS, metrics: false, tactics: false })
    expect(JSON.parse(storage.get('tifo_status_card_fields')!)).toEqual({ ...DEFAULT_FIELDS, metrics: false, tactics: false })
    expect(storage.has('cuji_status_card_fields')).toBe(false)
  })

  it('falls back to defaults for malformed legacy fields', () => {
    storage.set('cuji_status_card_fields', '{not json')

    expect(readStatusCardFields()).toEqual(DEFAULT_FIELDS)
    expect(storage.has('tifo_status_card_fields')).toBe(false)
  })

  it('isolates team and player fields and ignores non-boolean or unknown preferences', () => {
    storage.set('tifo_status_card_fields', JSON.stringify({ metrics: false }))
    storage.set('tifo_team_status_card_fields', JSON.stringify({ contact: false, basics: 'no', metrics: false }))
    expect(readTeamStatusCardFields()).toEqual({ ...DEFAULT_TEAM_FIELDS, contact: false })
    expect(readStatusCardFields()).toEqual({ ...DEFAULT_FIELDS, metrics: false })
  })

  it.each(['{bad', 'null', '[]'])('uses team defaults for invalid stored value %s', (value) => {
    storage.set('tifo_team_status_card_fields', value)
    expect(readTeamStatusCardFields()).toEqual(DEFAULT_TEAM_FIELDS)
  })

  it('enables new name switches when reading an old team preference record', () => {
    storage.set('tifo_team_status_card_fields', JSON.stringify({ basics: false, contact: false }))
    expect(readTeamStatusCardFields()).toEqual({ ...DEFAULT_TEAM_FIELDS, basics: false, contact: false, teamShortName: true, teamName: true, trophyWall: true })
  })

  it('preserves independently disabled name preferences', () => {
    storage.set('tifo_team_status_card_fields', JSON.stringify({ teamShortName: false, teamName: true }))
    expect(readTeamStatusCardFields()).toEqual({ ...DEFAULT_TEAM_FIELDS, teamShortName: false })
  })
})
