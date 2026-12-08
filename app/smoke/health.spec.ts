import { test, expect } from '@playwright/test'
import { gotoPage } from './helpers/nav'

// Guards against uncaught JS exceptions on key public pages. Network failures
// are tolerated (they depend on backend state); only genuine runtime crashes
// fail the test.

const PUBLIC_PAGES = [
  { name: 'home', path: '/pages/home/home' },
  { name: 'profile', path: '/pages/profile/profile' },
  { name: 'dev hub', path: '/pages/common/dev/dev' },
]

for (const { name, path } of PUBLIC_PAGES) {
  test(`${name} page has no uncaught exceptions`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))

    await gotoPage(page, path)
    await page.waitForTimeout(1500)

    const critical = errors.filter(
      (e) =>
        !e.includes('Failed to fetch') &&
        !e.includes('NetworkError') &&
        !e.includes('Network request failed') &&
        !e.includes('net::ERR') &&
        !e.includes('Request failed with status'),
    )
    expect(critical).toEqual([])
  })
}
