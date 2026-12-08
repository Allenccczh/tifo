import { describe, expect, it } from 'vitest'
import {
  PLAYER_MAIN_GRID,
  PLAYER_OTHER_GRID,
  TEAM_OTHER_GRID,
  ADMIN_OTHER_GRID,
  type GridItemConfig,
} from './profile-grid-config'

const ACCOUNT_URL = '/pages/profile/account/account'

// #151: the 账户管理 entry must appear in 常用功能 for all three roles. profile.tsx
// only renders 常用功能 when otherGrid.length > 0, so omitting it from
// ADMIN_OTHER_GRID (previously []) would silently drop 更新密码 / 注销账户 for admins.
describe('账户管理 grid entry', () => {
  const findAccount = (grid: GridItemConfig[]) =>
    grid.find((item) => item.key === 'account')

  it.each([
    ['player', PLAYER_OTHER_GRID],
    ['team', TEAM_OTHER_GRID],
    ['admin', ADMIN_OTHER_GRID],
  ])('exposes a navigable 账户管理 entry for %s', (_role, grid) => {
    const entry = findAccount(grid)
    expect(entry).toBeDefined()
    expect(entry?.label).toBe('账户管理')
    expect(entry?.action).toBe('navigate')
    expect(entry?.url).toBe(ACCOUNT_URL)
  })

  it('keeps admins non-empty so 常用功能 renders (regression guard)', () => {
    expect(ADMIN_OTHER_GRID.length).toBeGreaterThan(0)
  })

  it('shares one entry object across roles (no per-role duplication)', () => {
    expect(findAccount(PLAYER_OTHER_GRID)).toBe(findAccount(TEAM_OTHER_GRID))
    expect(findAccount(TEAM_OTHER_GRID)).toBe(findAccount(ADMIN_OTHER_GRID))
  })

  it('does not expose the obsolete team submit-review action', () => {
    expect(TEAM_OTHER_GRID.some((item) => item.key === 'submit')).toBe(false)
  })
})

describe('认证中心 entries', () => {
  it('exposes separate player-profile and real-name verification pages', () => {
    expect(PLAYER_MAIN_GRID.map(({ key, label, url }) => ({ key, label, url }))).toEqual([
      {
        key: 'onboarding',
        label: '球员认证',
        url: '/pages/profile/player/edit/onboarding/onboarding',
      },
      {
        key: 'identity-verification',
        label: '实名认证',
        url: '/pages/profile/player/identity-verification/identity-verification',
      },
    ])
  })
})
