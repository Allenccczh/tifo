import { test, expect } from './fixtures'
import { gotoPage, currentRoute } from './helpers/nav'

// Home is the discovery feed with three filter tabs
// (球员, 球队/经纪, 职位), a per-tab search box and a filter drawer.

test.describe('Home page', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('renders filter tabs and tabbar labels', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/home/home')
    const body = page.locator('body')
    await expect(page.locator('.home-tabs__item')).toHaveText(['球员', '球队/经纪', '职位'])
    await expect(page.locator('.home-tabs__item').first()).toHaveClass(/home-tabs__item--active/)
    await expect(page.locator('input[placeholder="搜索球员"]')).toBeVisible()
    // Tabbar
    await expect(body).toContainText('发现')
    await expect(body).toContainText('消息')
    await expect(body).toContainText('我的')
    await expect(body).toContainText('开发')
  })

  test('switching to 球队/经纪 activates it and updates search and filters', async ({
    loginAs,
  }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/home/home')
    const teamTab = page.locator('.home-tabs__item', { hasText: '球队/经纪' })
    await teamTab.click()
    await expect(teamTab).toHaveClass(/home-tabs__item--active/)
    await expect(page.locator('input[placeholder="搜索球队/经纪"]')).toBeVisible()
    await page.locator('.home-toolbar__action', { hasText: '筛选' }).click()
    await expect(page.getByText('球队/经纪筛选', { exact: true })).toBeVisible()
    for (const subject of ['工商主体', '个人经纪', '经纪公司']) {
      await expect(page.getByText(subject, { exact: true }).last()).toBeVisible()
    }
  })

  test('switching to 职位 tab activates it and updates the search box', async ({
    page,
  }) => {
    await gotoPage(page, '/pages/home/home')
    const jobTab = page.locator('.home-tabs__item', { hasText: '职位' })
    await jobTab.click()
    await expect(jobTab).toHaveClass(/home-tabs__item--active/)
    await expect(page.locator('input[placeholder="搜索职位"]')).toBeVisible()
  })

  test('search box accepts keyword input', async ({ page }) => {
    await gotoPage(page, '/pages/home/home')
    const search = page.locator('input[placeholder="搜索球员"]')
    await search.fill('前锋')
    await expect(search).toHaveValue('前锋')
  })

  test('filter drawer opens with an apply action', async ({ page }) => {
    await gotoPage(page, '/pages/home/home')
    await page.locator('.home-toolbar__action', { hasText: '筛选' }).click()
    await expect(page.getByText('确定')).toBeVisible()
  })

  test('tapping a card as a guest triggers the login guard modal', async ({
    page,
  }) => {
    await gotoPage(page, '/pages/home/home')
    await page.locator('.home-tabs__item', { hasText: '职位' }).click()
    const firstJob = page.locator('.job-card').first()
    await firstJob.waitFor({ timeout: 10_000 })
    await firstJob.click()
    // Guest guard intercepts before navigation and offers to log in.
    await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
    expect(currentRoute(page)).toContain('home')
  })

  test('authenticated user can open a job detail from a card', async ({
    loginAs,
  }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/home/home')
    await page.locator('.home-tabs__item', { hasText: '职位' }).click()
    const firstJob = page.locator('.job-card').first()
    await firstJob.waitFor({ timeout: 10_000 })
    await firstJob.click()
    await expect
      .poll(() => currentRoute(page), { timeout: 10_000 })
      .toContain('job-detail')
  })
})
