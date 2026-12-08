import { test, expect } from './fixtures'
import { gotoPage, currentRoute } from './helpers/nav'
import { loginViaForm, seedInvalidToken } from './helpers/auth'

// The H5 profile page exposes a phone-login form. These tests cover form
// validation, successful login per role, the guest guard, and 401 handling.

test.describe('Login form', () => {
  test('shows phone and password inputs', async ({ page }) => {
    await gotoPage(page, '/pages/profile/profile')
    const inputs = page.locator('input')
    await expect(inputs).toHaveCount(2)
    await expect(inputs.nth(0)).toHaveAttribute('placeholder', '手机号')
    await expect(inputs.nth(1)).toHaveAttribute('placeholder', '密码（至少6位）')
  })

  test('inputs accept user input', async ({ page }) => {
    await gotoPage(page, '/pages/profile/profile')
    const inputs = page.locator('input')
    await inputs.nth(0).fill('13800138000')
    await inputs.nth(1).fill('testpass')
    await expect(inputs.nth(0)).toHaveValue('13800138000')
    await expect(inputs.nth(1)).toHaveValue('testpass')
  })

  test('rejects submit with an empty phone', async ({ page }) => {
    await gotoPage(page, '/pages/profile/profile')
    await page.locator('.profile-agreement .nut-checkbox').click()
    await page.locator('.nut-button', { hasText: '登录' }).click()
    await expect(page.locator('body')).toContainText('请输入手机号')
    // Still on the login form (no auth happened).
    await expect(page.locator('input')).toHaveCount(2)
  })

  test('rejects submit with a too-short password', async ({ page }) => {
    await gotoPage(page, '/pages/profile/profile')
    await page.locator('.profile-agreement .nut-checkbox').click()
    await page.locator('input').nth(0).fill('13800000001')
    await page.locator('input').nth(1).fill('123')
    await page.locator('.nut-button', { hasText: '登录' }).click()
    await expect(page.locator('body')).toContainText('密码至少6位')
    await expect(page.locator('input')).toHaveCount(2)
  })

  test('requires active consent and keeps agreement reading independent', async ({ page }) => {
    await gotoPage(page, '/pages/profile/profile')
    const checkbox = page.locator('.profile-agreement .nut-checkbox')
    await expect(checkbox).toHaveAttribute('aria-checked', 'false')
    const loginRequests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/auth/login/')) loginRequests.push(request.url())
    })
    await page.locator('input').nth(0).fill('13800000001')
    await page.locator('input').nth(1).fill('123456')
    await page.locator('.nut-button', { hasText: '登录' }).click()
    await expect(page.locator('body')).toContainText('请先阅读并同意用户协议和隐私政策')
    expect(loginRequests).toEqual([])

    for (const title of ['《用户协议》', '《隐私政策》']) {
      await page.getByText(title, { exact: true }).click()
      await expect(page.locator('.taro_page_stationed .legal-doc')).toBeVisible()
      await page.goBack()
      await expect(page.locator('.taro_page_stationed .profile-agreement')).toBeVisible()
      await expect(checkbox).toHaveAttribute('aria-checked', 'false')
    }
    await checkbox.click()
    await page.getByText('《隐私政策》', { exact: true }).click()
    await expect(page.locator('.taro_page_stationed .legal-doc')).toBeVisible()
    await page.goBack()
    await expect(page.locator('.taro_page_stationed .profile-agreement')).toBeVisible()
    await expect(checkbox).toHaveAttribute('aria-checked', 'true')
    await checkbox.click()
    await page.locator('.nut-button', { hasText: '登录' }).click()
    await expect(page.locator('body')).toContainText('请先阅读并同意用户协议和隐私政策')
    expect(loginRequests).toEqual([])
  })
})

test.describe('Login by role', () => {
  test('player login lands on the player profile', async ({ page }) => {
    await loginViaForm(page, 'player')
    const body = page.locator('body')
    await expect(body).toContainText('球员认证')
    await expect(body).toContainText('退出登录')
  })

  test('team login lands on the team profile', async ({ page }) => {
    await loginViaForm(page, 'team')
    const body = page.locator('body')
    await expect(body).toContainText('发布职位')
    await expect(body).toContainText('退出登录')
  })

  test('admin login lands on the admin profile', async ({ page }) => {
    await loginViaForm(page, 'admin')
    const body = page.locator('body')
    await expect(body).toContainText('管理后台')
    await expect(body).toContainText('退出登录')
  })
})

test.describe('Guest guard', () => {
  test('chat list prompts guests to log in', async ({ page }) => {
    await gotoPage(page, '/pages/chat/list/list')
    await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
  })

  test('confirming the guard relaunches to the profile login', async ({ page }) => {
    await gotoPage(page, '/pages/chat/list/list')
    await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
    await page.getByText('前往登录', { exact: true }).click()
    await expect
      .poll(() => currentRoute(page), { timeout: 10_000 })
      .toContain('pages/profile/profile')
    await expect(page.locator('input[placeholder="手机号"]')).toBeVisible()
  })
})

test.describe('401 handling', () => {
  test('an invalid token is cleared and redirects to the login page', async ({
    page,
  }) => {
    await seedInvalidToken(page)
    await gotoPage(page, '/pages/profile/favorites/favorites')
    // request.ts clears auth on 401 and relaunches to the profile login.
    await expect
      .poll(() => currentRoute(page), { timeout: 10_000 })
      .toContain('pages/profile/profile')
    await expect(page.locator('input[placeholder="手机号"]')).toBeVisible()
  })
})
