export enum UserType {
  Unselected = 0,
  Player = 1,
  Team = 2,
  Agent = 3,
  Admin = 9,
}

export const USER_TYPE_LABELS: Record<UserType.Player | UserType.Team | UserType.Agent, string> = {
  [UserType.Player]: '球员',
  [UserType.Team]: '球队',
  [UserType.Agent]: '经纪',
}

export type Role = 'player' | 'team' | 'agent' | 'admin'

export const ROLE_TO_USER_TYPE: Record<Role, UserType> = {
  player: UserType.Player,
  team: UserType.Team,
  agent: UserType.Agent,
  admin: UserType.Admin,
}

export const USER_TYPE_TO_ROLE: Record<number, Role | null> = {
  0: null,
  1: 'player',
  2: 'team',
  3: 'agent',
  9: 'admin',
}

export const ROLE_LABELS: Record<Role, string> = {
  player: '球员',
  team: '球队',
  agent: '经纪',
  admin: '管理员',
}

export interface User {
  id: number
  openid: string
  unionid?: string
  phone?: string
  userType: number
  roles?: Role[]
  activeRole?: Role | null
  nickname?: string
  avatarUrl?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface LoginResponse {
  token: string
  userId: number
  userType: number
  roles?: Role[]
  nickname?: string
  avatarUrl?: string
  phone?: string
}

export type AvatarUser = Pick<User, 'id' | 'nickname' | 'avatarUrl'>

export interface SetUserTypePayload {
  userType: 1 | 2
}

export interface SetActiveRolePayload {
  role: Role
}
