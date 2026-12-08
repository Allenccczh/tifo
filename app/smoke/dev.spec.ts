import { test, expect } from '@playwright/test'
import { gotoPage } from './helpers/nav'

// Developer showcase pages — render-only, and registered in development builds
// only (see app.config.ts). The smoke suite targets the H5 dev server, so they
// exist here. Assert their distinctive section headings actually render (not
// just "body visible").

test.describe('Dev showcase pages', () => {
  test('dev hub lists the showcase entries', async ({ page }) => {
    await gotoPage(page, '/pages/common/dev/dev')
    const body = page.locator('body')
    await expect(body).toContainText('开发工具')
    await expect(body).toContainText('系统诊断')
    await expect(body).toContainText('踢否 品牌展示')
    await expect(body).toContainText('NutUI 组件')
  })

  test('brand page renders the brand showcase sections', async ({ page }) => {
    await gotoPage(page, '/pages/common/dev/brand/brand')
    const body = page.locator('body')
    await expect(body).toContainText('动态 Loading 组件')
    await expect(body).toContainText('主题色卡')
    await expect(body).toContainText('踢否 自定义图标')
  })

  test('nutui page renders component group headings', async ({ page }) => {
    await gotoPage(page, '/pages/common/dev/nutui/nutui')
    const body = page.locator('body')
    await expect(body).toContainText('Icon 图标')
    await expect(body).toContainText('Button 按钮')
    await expect(body).toContainText('Input 输入框')
  })

  test('devinfo page renders the runtime inspector', async ({ page }) => {
    await gotoPage(page, '/pages/common/dev/devinfo/devinfo')
    const body = page.locator('body')
    await expect(body).toContainText('SYSTEM DIAGNOSTICS')
    await expect(body).toContainText('BUILD INFO')
    await expect(body).toContainText('SERVER CONNECTION')
  })
})
