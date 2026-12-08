import { test, expect } from './fixtures'
import { gotoPage } from './helpers/nav'

// Status-card template picker + preview. Players pick from seeded templates and
// preview their own player/team card. The picker is guest-guarded.

test.describe('Card templates — guest guard', () => {
  test('card select prompts login for guests', async ({ page }) => {
    await gotoPage(page, '/pages/common/card/select/select')
    await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
  })
})

test.describe('Card templates — player', () => {
  test('select lists the seeded templates', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/common/card/select/select')
    const body = page.locator('body')
    await expect(body).toContainText('暗夜简约')
    await expect(body).toContainText('清新运动')
    await expect(body).toContainText('黑曜荧光')
    await expect(body).not.toContainText('踢否荧光')
    await expect(page.locator('.card-select__title .card-select__thumb')).toHaveCount(3)
    await expect(page.locator('.card-select__poster-slot .card-select__poster')).toHaveCount(3, { timeout: 15_000 })
  })

  test('preview renders the card canvas for the player', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/common/card/preview/preview?templateId=1')
    // The card canvas mounts; no error placeholder is shown for a complete profile.
    await expect(page.locator('.card-preview__canvas')).toBeVisible()
    await expect(page.locator('body')).not.toContainText('请先完善球员档案')
  })
})

test.describe('Card templates — team', () => {
  test('select renders the owned team thumbnails', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/common/card/select/select')
    await expect(page.locator('.card-select__poster-slot .card-select__poster')).toHaveCount(3, { timeout: 15_000 })
  })

  test('preview renders the team canvas and field controls', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/common/card/preview/preview?templateId=1')
    await expect(page.locator('.card-preview__canvas')).toBeVisible()
    await expect(page.locator('body')).toContainText('社交二维码')
  })
})
