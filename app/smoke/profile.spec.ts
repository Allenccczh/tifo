import { test, expect } from './fixtures'
import { gotoPage, currentRoute } from './helpers/nav'

// Authenticated profile content and real tabbar navigation (route changes,
// not just text presence).

test.describe('Authenticated profile', () => {
  test('player profile shows the nickname and player sections', async ({
    loginAs,
  }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/profile')
    const body = page.locator('body')
    await expect(body).toContainText('测试球员')
    await expect(body).toContainText('球员认证')
    await expect(body).toContainText('退出登录')
  })

  test('team profile shows team management sections', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/profile')
    const body = page.locator('body')
    await expect(body).toContainText('编辑球队')
    await expect(body).toContainText('我的职位')
  })
})

test.describe('Tabbar navigation', () => {
  test('guest can switch from home to the dev tab', async ({ page }) => {
    await gotoPage(page, '/pages/home/home')
    await page.locator('.nut-tabbar').getByText('开发').click()
    await expect
      .poll(() => currentRoute(page), { timeout: 10_000 })
      .toContain('pages/common/dev/dev')
  })

  test('authenticated user navigates profile → home → messages', async ({
    loginAs,
  }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/profile')

    await page.locator('.nut-tabbar').getByText('发现').click()
    await expect
      .poll(() => currentRoute(page), { timeout: 10_000 })
      .toContain('pages/home/home')

    await page.locator('.nut-tabbar').getByText('消息').click()
    await expect
      .poll(() => currentRoute(page), { timeout: 10_000 })
      .toContain('pages/chat/list/list')
    // Authenticated: no guest guard, the conversation list renders.
    await expect(page.locator('body')).not.toContainText('需要登录才能使用该功能')
  })
})
