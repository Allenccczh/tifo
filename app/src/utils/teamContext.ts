import Taro from '@tarojs/taro'
import { readStorageWithLegacy } from './storage'

const KEY = 'tifo_active_team_id'
const LEGACY_KEY = 'cuji_active_team_id'

function parseTeamId(raw: unknown): number | undefined {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : undefined
}

export function getActiveTeamId(): number | undefined {
  return readStorageWithLegacy(KEY, LEGACY_KEY, parseTeamId, String)
}

export function setActiveTeamId(teamId: number) {
  Taro.setStorageSync(KEY, String(teamId))
}

export function clearActiveTeamId() {
  Taro.removeStorageSync(KEY)
}
