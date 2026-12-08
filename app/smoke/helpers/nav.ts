import type { Page } from '@playwright/test'

// H5 uses hash-based routing: /#/pages/foo/foo
export const h5 = (path: string) => `/#${path}`

// Wait for the Taro H5 app shell to be mounted and settled.
export async function waitForApp(page: Page): Promise<void> {
  await page.waitForLoadState('domcontentloaded')
  // Taro mounts into #app; tolerate timing differences across pages.
  await page
    .locator('#app')
    .waitFor({ state: 'attached', timeout: 5_000 })
    .catch(() => {})
}

// Navigate to an in-app route and wait for the shell to be ready.
export async function gotoPage(page: Page, path: string): Promise<void> {
  await page.goto(h5(path))
  await waitForApp(page)
}

// Read the current in-app hash route (without the leading '#').
export function currentRoute(page: Page): string {
  const url = new URL(page.url())
  return url.hash.replace(/^#/, '')
}
