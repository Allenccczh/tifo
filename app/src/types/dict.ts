export interface Position {
  id: number
  name: string
  abbreviation: string
  fullNameEn?: string
  enabled: boolean
  sortOrder: number
}

export interface TacticalRole {
  id: number
  name: string
  groupName: string
  enabled: boolean
  sortOrder: number
}

export interface Competition {
  id: number
  name: string
  type: string
  level: string
  parentId?: number | null
  enabled: boolean
  sortOrder: number
}

export interface RoleCategory {
  id: number
  name: string
  enabled: boolean
  sortOrder: number
}
