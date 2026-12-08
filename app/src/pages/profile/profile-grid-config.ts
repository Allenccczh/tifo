import {
  IconCard, IconShieldCheck, IconEye, IconBell,
  IconEdit, IconSettings, IconDocument, IconWhistle, IconUserAdd, IconBriefcase, IconTrophy,
  IconShield,
} from '@/components/icons/tifo-icons'

export type GridItemConfig = {
  key: string
  label: string
  icon: React.ComponentType<any>
  action: 'navigate' | 'submit'
  url?: string
}

// 账户管理 second-level entry (#151). Shared across all three roles so admins
// keep access to 更新密码 / 注销账户 — dropping it from ADMIN_OTHER_GRID would
// stop 常用功能 from rendering at all for admins (see profile.tsx render guard).
const ACCOUNT_ENTRY: GridItemConfig = {
  key: 'account',
  label: '账户管理',
  icon: IconShield,
  action: 'navigate',
  url: '/pages/profile/account/account',
}

// Player grids
export const PLAYER_MAIN_GRID: GridItemConfig[] = [
  { key: 'onboarding', label: '球员认证', icon: IconShieldCheck, action: 'navigate', url: '/pages/profile/player/edit/onboarding/onboarding' },
  { key: 'identity-verification', label: '实名认证', icon: IconShield, action: 'navigate', url: '/pages/profile/player/identity-verification/identity-verification' },
]
export const PLAYER_OTHER_GRID: GridItemConfig[] = [
  { key: 'card', label: '我的状态图', icon: IconCard, action: 'navigate', url: '/pages/common/card/select/select' },
  { key: 'team-identities', label: '球队身份', icon: IconShieldCheck, action: 'navigate', url: '/pages/profile/team/identities/identities' },
  { key: 'invitations', label: '球队邀请', icon: IconBell, action: 'navigate', url: '/pages/profile/invitations/invitations' },
  { key: 'views', label: '谁看过我', icon: IconEye, action: 'navigate', url: '/pages/profile/views/views' },
  { key: 'competition-suggestion', label: '赛事搜集', icon: IconTrophy, action: 'navigate', url: '/pages/profile/competition-suggestion/competition-suggestion' },
  ACCOUNT_ENTRY,
]

// Team grids
const JOB_ENTRIES: GridItemConfig[] = [
  { key: 'publish', label: '发布职位', icon: IconWhistle, action: 'navigate', url: '/pages/profile/team/job-form/job-form' },
  { key: 'my-jobs', label: '我的职位', icon: IconBriefcase, action: 'navigate', url: '/pages/profile/team/jobs/jobs' },
]

export const AGENT_MAIN_GRID: GridItemConfig[] = [
  { key: 'edit-agent', label: '基础信息', icon: IconEdit, action: 'navigate', url: '/pages/profile/agent/form' },
  ...JOB_ENTRIES,
]
export const AGENT_OTHER_GRID: GridItemConfig[] = [ACCOUNT_ENTRY]

export const TEAM_MAIN_GRID: GridItemConfig[] = [
  { key: 'edit-team', label: '编辑球队', icon: IconEdit, action: 'navigate', url: '/pages/profile/team/form/form' },
  { key: 'team-identities', label: '球队身份', icon: IconShieldCheck, action: 'navigate', url: '/pages/profile/team/identities/identities' },
  { key: 'card', label: '我的状态图', icon: IconCard, action: 'navigate', url: '/pages/common/card/select/select' },
  ...JOB_ENTRIES,
  { key: 'invite', label: '邀请球员', icon: IconUserAdd, action: 'navigate', url: '/pages/profile/team/invite/invite' },
]
export const TEAM_OTHER_GRID: GridItemConfig[] = [
  { key: 'views', label: '谁看过我', icon: IconEye, action: 'navigate', url: '/pages/profile/views/views' },
  { key: 'competition-suggestion', label: '赛事搜集', icon: IconTrophy, action: 'navigate', url: '/pages/profile/competition-suggestion/competition-suggestion' },
  ACCOUNT_ENTRY,
]

// Admin grids
export const ADMIN_MAIN_GRID: GridItemConfig[] = [
  { key: 'admin', label: '管理后台', icon: IconSettings, action: 'navigate', url: '/pages/common/admin/list/list' },
  { key: 'audit', label: '审核列表', icon: IconDocument, action: 'navigate', url: '/pages/common/admin/list/list' },
  { key: 'card', label: '我的状态图', icon: IconCard, action: 'navigate', url: '/pages/common/card/select/select' },
]
export const ADMIN_OTHER_GRID: GridItemConfig[] = [
  ACCOUNT_ENTRY,
]

// Account section — role-independent account-level operations (#145, #146).
// Rendered with CellGroup + Cell (not the icon Grid) below 常用功能. A single
// shared config, not duplicated across the per-role groups.
export type AccountItemConfig = {
  key: string
  title: string
  description?: string
  url: string
  danger?: boolean
  /**
   * Only actionable in the WeChat Mini Program (e.g. needs getPhoneNumber).
   * The row still renders on H5; tapping it explains why instead of navigating.
   */
  weappOnly?: boolean
}

export const ACCOUNT_SECTION: AccountItemConfig[] = [
  {
    key: 'password',
    title: '更新密码',
    description: '设置或修改登录密码',
    url: '/pages/profile/account/password/password',
    weappOnly: true,
  },
  {
    key: 'delete-account',
    title: '注销账户',
    description: '永久删除账户及个人信息',
    url: '/pages/profile/account/account-delete/account-delete',
    danger: true,
  },
]
