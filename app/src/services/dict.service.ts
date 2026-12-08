import { get } from '@/utils/request'
import type { Position, TacticalRole, Competition, RoleCategory } from '@/types'

type TacticalRoleResponse = TacticalRole[] | Record<string, TacticalRole[]>

function normalizeTacticalRoles(response: TacticalRoleResponse): TacticalRole[] {
  return Array.isArray(response) ? response : Object.values(response).flatMap((r) => r)
}

// Generic cached fetcher
const cache = new Map<string, any>()

async function getCached<T>(key: string, endpoint: string, transform?: (r: any) => T): Promise<T> {
  if (cache.has(key)) return cache.get(key)
  const res = await get<any>(endpoint)
  const data = transform ? transform(res) : res
  cache.set(key, data)
  return data
}

export const getPositions = () => getCached<Position[]>('positions', '/dict/positions')
export const getTacticalRoles = () => getCached<TacticalRole[]>('tacticalRoles', '/dict/tactical-roles', normalizeTacticalRoles)
export const getCompetitions = () => getCached<Competition[]>('competitions', '/dict/competitions')
export const getRoleCategories = () => getCached<RoleCategory[]>('roleCategories', '/dict/role-categories')

export function clearDictCache() {
  cache.clear()
}
