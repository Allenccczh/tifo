import { test, expect } from '@playwright/test'

test.describe('Login page', () => {
  test('renders phone and password inputs', async ({ page }) => {
    await page.goto('/admin/login')
    await expect(page.getByText('TiFo 管理后台')).toBeVisible()
    await expect(page.locator('input#phone')).toBeVisible()
    await expect(page.locator('input#password')).toBeVisible()
  })

  test('shows validation errors on empty submit', async ({ page }) => {
    await page.goto('/admin/login')
    await page.getByRole('button', { name: /登\s*录/ }).click()
    await expect(page.getByText('请输入手机号')).toBeVisible()
    await expect(page.getByText('请输入密码')).toBeVisible()
  })
})

test.describe('Unauthorized access', () => {
  test('redirects to login when visiting dashboard without auth', async ({ page }) => {
    await page.goto('/admin/dashboard')
    await page.waitForURL('**/admin/login')
    await expect(page.getByText('TiFo 管理后台')).toBeVisible()
  })

  test('redirects to login when visiting audit page without auth', async ({ page }) => {
    await page.goto('/admin/audit/players')
    await page.waitForURL('**/admin/login')
  })

  test('redirects to login when visiting users page without auth', async ({ page }) => {
    await page.goto('/admin/users')
    await page.waitForURL('**/admin/login')
  })
})

test.describe('No critical JS errors', () => {
  test('login page has no uncaught exceptions', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.goto('/admin/login')
    await page.waitForTimeout(2000)
    const critical = errors.filter(
      (e) => !e.includes('Failed to fetch') && !e.includes('NetworkError') && !e.includes('net::ERR'),
    )
    expect(critical).toEqual([])
  })
})
