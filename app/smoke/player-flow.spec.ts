import { test, expect } from './fixtures'
import { gotoPage } from './helpers/nav'

// All five sections share one persistent form. Only the audit-submit response
// is stubbed below to preserve the shared seeded player's approved audit state.

test.describe('Player onboarding (authenticated)', () => {
  test('renders all sections and one persistent submit button', async ({ loginAs }) => {
    const page = await loginAs('player')
    await page.setViewportSize({ width: 390, height: 844 })
    await gotoPage(page, '/pages/profile/player/edit/onboarding/onboarding')
    const tabs = page.locator('.nut-tabs')
    for (const title of ['基础', '位置', '经历', '高光', '教育地区']) {
      await expect(tabs.getByText(title, { exact: true })).toBeVisible()
    }
    await expect(page.locator('.onboarding__section')).toHaveCount(5)
    await expect(page.locator('.nut-form')).toHaveCount(1)
    await expect(page.getByText('保存', { exact: true })).toHaveCount(0)
    await expect(page.getByText('保存并提交审核', { exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.locator('body')).toContainText('真实姓名')
  })

  test('clicking and manual scrolling update navigation without losing input', async ({ loginAs }) => {
    const page = await loginAs('player')
    await page.setViewportSize({ width: 390, height: 844 })
    await gotoPage(page, '/pages/profile/player/edit/onboarding/onboarding')
    const tabs = page.locator('.nut-tabs')
    const nationality = page.getByRole('textbox', { name: '如：中国', exact: true })
    await nationality.fill('统一表单测试')
    await tabs.getByText('位置', { exact: true }).click()
    await expect(page.locator('.nut-tabs-titles-item-active')).toHaveText('位置')
    await expect(page.getByText('比赛类型', { exact: true })).toBeInViewport()
    await tabs.getByText('高光', { exact: true }).click()
    const highlights = page.getByRole('textbox', { name: '请描述你的职业高光时刻' })
    await highlights.fill('多行高光\n' + '未保存内容'.repeat(35))
    await tabs.getByText('基础', { exact: true }).click()
    await expect(nationality).toHaveValue('统一表单测试')
    await tabs.getByText('高光', { exact: true }).click()
    await expect(highlights).toHaveValue('多行高光\n' + '未保存内容'.repeat(35))
    await expect.poll(() => page.locator('.onboarding__section').nth(3).evaluate((section) => {
      const body = section.closest('.onboarding__scroll')!
      return Math.abs(section.getBoundingClientRect().top - body.getBoundingClientRect().top)
    })).toBeLessThan(2)
    await page.locator('.onboarding__scroll').hover({ position: { x: 8, y: 8 } })
    await page.mouse.wheel(0, -10000)
    await expect(page.locator('.nut-tabs-titles-item-active')).toHaveText('基础')
    await tabs.getByText('教育地区', { exact: true }).click()
    await expect(page.getByText('户籍信息', { exact: true })).toBeInViewport()
    await expect(page.locator('.nut-tabs-titles-item-active')).toHaveText('教育地区')
    await expect(page.getByText('保存并提交审核', { exact: true })).toBeInViewport({ ratio: 1 })
  })
})

test.describe('Player edit — save round-trip', () => {
  test('basic edit form is prefilled from the saved profile', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/player/edit/basic/basic')
    // The existing profile loads into the form fields.
    await expect(page.locator('input').first()).toHaveValue('测试球员')
    const body = page.locator('body')
    await expect(body).toContainText('身体数据')
    await expect(body).not.toContainText('身份验证')
    await expect(page.getByPlaceholder('请输入18位身份证号')).toHaveCount(0)
  })

  test('saves all sections before submitting review and opens the result page', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/player/edit/highlights/highlights')
    await expect(page.locator('body')).toContainText('高光履历')
    await page.route('**/api/v1/players/me/submit', (route) => route.fulfill({ json: { code: 0, message: 'success', data: null } }))
    const saved = page.waitForResponse((response) => response.url().endsWith('/players/me/partial') && response.request().method() === 'PUT')
    await page.locator('.nut-button', { hasText: '保存并提交审核' }).click()
    const response = await saved
    expect(response.ok()).toBe(true)
    const payload = response.request().postDataJSON()
    for (const key of ['realName', 'birthDate', 'positionIds', 'careerStatus', 'careers', 'proHighlights', 'hukouProvince', 'educationStatus']) expect(payload).toHaveProperty(key)
    expect(payload).not.toHaveProperty('idNumber')
    await expect(page.locator('body')).toContainText('信息已提交审核，请等待管理员审核')
  })
})

test.describe('Player edit — direct step routes', () => {
  const STEPS = [
    { name: 'position', path: '/pages/profile/player/edit/position/position', marker: '比赛类型' },
    { name: 'career', path: '/pages/profile/player/edit/career/career', marker: '职业状态' },
    { name: 'location', path: '/pages/profile/player/edit/location/location', marker: '户籍信息' },
  ]
  for (const { name, path, marker } of STEPS) {
    test(`${name} edit page renders directly`, async ({ loginAs }) => {
      const page = await loginAs('player')
      await gotoPage(page, path)
      await expect(page.locator('body')).toContainText(marker)
      await expect(page.locator('.onboarding__section')).toHaveCount(5)
      await expect(page.locator('.nut-tabs-titles-item-active')).toHaveText(name === 'position' ? '位置' : name === 'career' ? '经历' : '教育地区')
    })
  }
})

test.describe('Player create — validation', () => {
  test('rejects an empty name with a required-field toast', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/player/create/create')
    await expect(page.locator('body')).toContainText('先填一个名字即可创建球员角色')
    await page.locator('.nut-button', { hasText: '创建球员角色' }).click()
    await expect(page.locator('body')).toContainText('请输入真实姓名')
  })
})

test.describe('Player result page', () => {
  test('shows the audit-submitted confirmation', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/profile/player/result/result')
    await expect(page.locator('body')).toContainText('信息已提交审核，请等待管理员审核')
    await expect(page.locator('body')).toContainText('返回首页')
  })
})
