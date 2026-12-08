import { test, expect } from './fixtures'
import { gotoPage } from './helpers/nav'
import { apiGet, apiLogin } from './helpers/api'

async function fixtureId(request: Parameters<typeof apiLogin>[0], type: 'players' | 'teams') {
  const session = await apiLogin(request, 'admin')
  const data = await apiGet<{ items: Array<{ id: number; realName?: string; teamName?: string }> }>(
    request,
    session,
    `/api/v1/admin/${type}?page=1&pageSize=100`,
  )
  const profile = data.items.find((item) =>
    type === 'players' ? item.realName === '测试球员' : item.teamName === '测试球队足球俱乐部',
  )
  expect(profile, `seeded ${type} fixture should exist`).toBeTruthy()
  return profile!.id
}

// Admin-only surfaces: the in-app admin landing (role-gated), the audit list,
// and the review detail with approve / reject actions. Driven as the seeded
// admin account (13800000000) without mutating persistent audit history.

test.describe('Admin landing', () => {
  test('non-admins do not get the management landing', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/admin-landing/admin-landing')
    // The role guard kicks the non-admin out, so the admin-only content
    // (the copy-backend-URL action) is never usable for them.
    await expect(page.locator('body')).not.toContainText('复制后台地址')
  })

  test('admins see the management landing', async ({ loginAs }) => {
    const page = await loginAs('admin')
    await gotoPage(page, '/pages/admin-landing/admin-landing')
    const body = page.locator('body')
    await expect(body).toContainText('管理后台')
    await expect(body).toContainText('复制后台地址')
  })
})

test.describe('Admin audit list', () => {
  test('renders the player/team tabs and approved data', async ({ loginAs }) => {
    const page = await loginAs('admin')
    await gotoPage(page, '/pages/common/admin/list/list')
    const body = page.locator('body')
    await expect(body).toContainText('球员')
    await expect(body).toContainText('球队')
    await page.getByText('已通过', { exact: true }).click()
    await expect(page.locator('.nut-cell').first()).toBeVisible()
  })
})

test.describe('Admin review', () => {
  test('renders a player profile detail with audit actions', async ({ loginAs, request }) => {
    const id = await fixtureId(request, 'players')
    const page = await loginAs('admin')
    await gotoPage(page, `/pages/common/admin/review/review?type=player&id=${id}`)
    const body = page.locator('body')
    await expect(body).toContainText('测试球员')
    await expect(body).toContainText('审核状态')
    await expect(page.locator('.nut-button', { hasText: '通过' })).toBeVisible()
  })

  test('rejecting without a reason is blocked', async ({ loginAs, request }) => {
    const id = await fixtureId(request, 'teams')
    const page = await loginAs('admin')
    await gotoPage(page, `/pages/common/admin/review/review?type=team&id=${id}`)
    await page.locator('.nut-button', { hasText: '驳回' }).first().click()
    await page.locator('.nut-button', { hasText: '确认驳回' }).click()
    await expect(page.locator('body')).toContainText('请填写驳回原因')
  })

  test('renders an approved profile status', async ({ loginAs, request }) => {
    const id = await fixtureId(request, 'players')
    const page = await loginAs('admin')
    await gotoPage(page, `/pages/common/admin/review/review?type=player&id=${id}`)
    await expect(page.locator('body')).toContainText('已通过')
  })
})
