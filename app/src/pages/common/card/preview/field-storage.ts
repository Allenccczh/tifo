import Taro from '@tarojs/taro'
import { readStorageWithLegacy } from '@/utils/storage'
import { DEFAULT_CARD_FIELDS, DEFAULT_TEAM_CARD_FIELDS } from '@/utils/card/theme'
import type { CardFieldOptions, TeamCardFieldOptions } from '@/types'

export const FIELD_STORAGE_KEYS = { player: 'tifo_status_card_fields', team: 'tifo_team_status_card_fields' }
const LEGACY_STORAGE_KEY = 'cuji_status_card_fields'

export const DEFAULT_FIELDS = DEFAULT_CARD_FIELDS
export const DEFAULT_TEAM_FIELDS = DEFAULT_TEAM_CARD_FIELDS

function parseFields<T extends Record<string, boolean>>(raw: unknown, defaults: T): T | undefined {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined
    return Object.keys(defaults).reduce<T>(
      (fields, key) => typeof data[key] === 'boolean' ? { ...fields, [key]: data[key] } : fields,
      { ...defaults },
    )
  } catch {
    return undefined
  }
}

export function readStatusCardFields(): CardFieldOptions {
  return readStorageWithLegacy(FIELD_STORAGE_KEYS.player, LEGACY_STORAGE_KEY, (raw) => parseFields(raw, DEFAULT_FIELDS), JSON.stringify) ?? DEFAULT_FIELDS
}

export function readTeamStatusCardFields(): TeamCardFieldOptions {
  try {
    return parseFields(Taro.getStorageSync(FIELD_STORAGE_KEYS.team), DEFAULT_TEAM_FIELDS) ?? DEFAULT_TEAM_FIELDS
  } catch {
    return DEFAULT_TEAM_FIELDS
  }
}
