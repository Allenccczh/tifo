import { test, expect } from './fixtures'
import { gotoPage } from './helpers/nav'

// The "my lists" pages (favorites / applications / invitations / profile-views)
// all guard guests via the login modal and render real seeded data once
// authenticated. The canonical seed provides the application and profile view;
// global setup idempotently ensures one favorite, with no invitations.

const LIST_PAGES = [
  { name: 'favorites', path: '/pages/profile/favorites/favorites' },
  { name: 'applications', path: '/pages/profile/applications/applications' },
  { name: 'invitations', path: '/pages/profile/invitations/invitations' },
  { name: 'views', path: '/pages/profile/views/views' },
] as const

test.describe('My lists — guest guard', () => {
  for (const { name, path } of LIST_PAGES) {
    test(`${name} prompts login for guests`, async ({ page }) => {
      await gotoPage(page, path)
      await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
    })
  }
})

test.describe('My lists — authenticated (populated)', () => {
  test('favorites shows the seeded favorited job', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/favorites/favorites')
    await expect(page.locator('.favorites__row').first()).toBeVisible()
    await expect(page.locator('body')).toContainText('测试球队招募前场攻击手')
    await expect(page.locator('body')).toContainText('职位')
  })

  test('applications shows the seeded applied jobs', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/applications/applications')
    await expect(page.locator('body')).not.toContainText('还没有投递记录')
    await expect(page.locator('body')).toContainText('测试球队招募前场攻击手')
  })

  test('profile-views shows the team that viewed the player', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/views/views')
    await expect(page.locator('body')).toContainText('隐身访问')
    await expect(page.locator('.views__row').first()).toBeVisible()
    await expect(page.locator('body')).toContainText('测试球队足球俱乐部')
  })
})

test.describe('My lists — authenticated (empty)', () => {
  test('invitations shows the empty state for the player', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/invitations/invitations')
    await expect(page.locator('body')).not.toContainText('需要登录才能使用该功能')
    await expect(page.locator('body')).toContainText('暂无球队消息')
  })
})
