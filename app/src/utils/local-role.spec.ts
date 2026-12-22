import { expect, test } from 'vitest'
import { localRequest } from './local-request'

test('本地切换球队后刷新保留身份并能读取球队档案', () => {
  const profile = () => localRequest('GET', '/auth/profile')
  expect(profile()).toMatchObject({ roles: ['player', 'team'] })
  try {
    expect(localRequest('PUT', '/auth/active-role', { role: 'team' })).toMatchObject({ token: 'offline-only', userType: 2 })
    expect(profile()).toMatchObject({ activeRole: 'team' })
    expect(localRequest('GET', '/teams/me')).toMatchObject({ id: 1, auditStatus: 1, teamName: '杭州青岚' })
  } finally {
    localRequest('PUT', '/auth/active-role', { role: 'player' })
  }
  expect(profile()).toMatchObject({ activeRole: 'player', userType: 1 })
})
