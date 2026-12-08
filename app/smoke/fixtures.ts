import { test as base } from '@playwright/test'
import type { BrowserContext, Page } from '@playwright/test'
import { storageStateFor } from './helpers/auth'
import type { Role } from './helpers/accounts'

interface TifoFixtures {
  // Open a fresh, already-authenticated page for the given role. Multiple calls
  // yield independent contexts (e.g. player + team for two-party chat). All
  // contexts are torn down automatically at the end of the test.
  loginAs: (role: Role) => Promise<Page>
}

export const test = base.extend<TifoFixtures>({
  loginAs: async ({ browser }, use) => {
    const opened: BrowserContext[] = []
    const open = async (role: Role): Promise<Page> => {
      const storageState = await storageStateFor(browser, role)
      const context = await browser.newContext({ storageState })
      opened.push(context)
      return context.newPage()
    }
    await use(open)
    for (const context of opened) await context.close()
  },
})

export { expect } from '@playwright/test'
export type { Role }
