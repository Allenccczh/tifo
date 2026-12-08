// Seeded test accounts (see server/prisma/seed.ts). The H5 phone-login form
// registers-or-logs-in by phone, so these credentials map to the seeded
// player / team / admin users.
export type Role = 'player' | 'team' | 'admin'

export interface Account {
  phone: string
  password: string
  userType: number
  nickname: string
}

export const ACCOUNTS: Record<Role, Account> = {
  player: { phone: '13800000001', password: '123456', userType: 1, nickname: '测试球员' },
  team: { phone: '13800000002', password: '123456', userType: 2, nickname: '测试球队' },
  admin: { phone: '13800000000', password: '123456', userType: 9, nickname: '管理员' },
}
