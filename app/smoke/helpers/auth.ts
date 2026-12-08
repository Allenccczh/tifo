import { expect } from '@playwright/test'
import type { Browser, BrowserContext, Page } from '@playwright/test'
import { ACCOUNTS, type Role } from './accounts'
import { h5 } from './nav'

const STORAGE_KEY = 'tifo_auth'

// Drive the real H5 phone-login form and wait for the authenticated profile.
export async function loginViaForm(page: Page, role: Role): Promise<void> {
  const acc = ACCOUNTS[role]
  await page.goto(h5('/pages/profile/profile'))
  const inputs = page.locator('input')
  await inputs.nth(0).waitFor({ timeout: 10_000 })
  await inputs.nth(0).fill(acc.phone)
  await inputs.nth(1).fill(acc.password)
  await page.locator('.profile-agreement .nut-checkbox').click()
  // The clickable target is the NutUI button element, not the inner text node.
  await page.locator('.nut-button', { hasText: '登录' }).click()
  // Authenticated profile (any role) renders the logout entry.
  await expect(page.locator('body')).toContainText('退出登录', { timeout: 15_000 })
}

// Captured storageState per role, reused across contexts in a worker.
const stateCache = new Map<Role, Awaited<ReturnType<BrowserContext['storageState']>>>()

// Log in once per role via the form and capture the resulting storageState so
// other contexts can start already authenticated without re-driving the form.
export async function storageStateFor(browser: Browser, role: Role) {
  const cached = stateCache.get(role)
  if (cached) return cached
  const context = await browser.newContext()
  try {
    const page = await context.newPage()
    await loginViaForm(page, role)
    const state = await context.storageState()
    stateCache.set(role, state)
    return state
  } finally {
    await context.close()
  }
}

// Read the persisted auth payload (token, userId, userType, ...) from the page.
// Taro H5 wraps stored values as {"data": "<stringified payload>"}.
export async function readAuth(page: Page): Promise<any | null> {
  const raw = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)
  if (!raw) return null
  try {
    const outer = JSON.parse(raw)
    const inner = typeof outer?.data === 'string' ? outer.data : outer
    return typeof inner === 'string' ? JSON.parse(inner) : inner
  } catch {
    return null
  }
}

// Seed an invalid token before any app code runs, to exercise 401 handling.
// Mirrors Taro H5's storage envelope so rehydrate() picks it up.
export async function seedInvalidToken(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    const payload = {
      token: 'invalid.jwt.token',
      userId: 999999,
      userType: 1,
      roles: ['player'],
      nickname: 'expired',
      phone: null,
      avatarUrl: null,
    }
    window.localStorage.setItem(key, JSON.stringify({ data: JSON.stringify(payload) }))
  }, STORAGE_KEY)
}
