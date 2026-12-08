import request from './request'

interface DictItem {
  id: number
  name: string
  [key: string]: any
}

export function getPositions(): Promise<DictItem[]> {
  return request.get('/dict/positions')
}

export function getTacticalRoles(): Promise<DictItem[]> {
  return request.get('/dict/tactical-roles')
}

export function getCompetitions(): Promise<DictItem[]> {
  return request.get('/dict/competitions')
}

export function getRoleCategories(): Promise<DictItem[]> {
  return request.get('/dict/role-categories')
}

export function createDictEntry(type: string, data: Record<string, any>) {
  return request.post(`/admin/dict/${type}`, data)
}

export function editDictEntry(type: string, id: number, data: Record<string, any>) {
  return request.put(`/admin/dict/${type}/${id}`, data)
}

export function deleteDictEntry(type: string, id: number) {
  return request.delete(`/admin/dict/${type}/${id}`)
}

export interface CustomCompetition {
  value: string
  teamCount: number
  teams: { id: number; teamName: string }[]
}

export function getCustomCompetitions(): Promise<CustomCompetition[]> {
  return request.get('/admin/custom-competitions')
}

export function editCustomCompetition(source: string, value: string) {
  return request.put('/admin/custom-competitions', { source, value })
}

export function mergeCustomCompetition(source: string, competitionId: number) {
  return request.post('/admin/custom-competitions/merge', { source, competitionId })
}

export function promoteCustomCompetition(data: {
  source: string
  name?: string
  type: string
  level: string
  sortOrder?: number
}) {
  return request.post('/admin/custom-competitions/promote', data)
}
