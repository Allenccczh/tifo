import { test, expect } from './fixtures'
import { gotoPage, currentRoute } from './helpers/nav'
import { apiLogin, apiGet, apiPost, apiPut, apiDel } from './helpers/api'

// Team-side management flows, driven as the seeded team owner (13800000002),
// who owns "测试球队足球俱乐部" (team 17) with published jobs and one applicant
// (the seeded player). Covers the team form, jobs list, applicants, identities,
// invite, and a real end-to-end job publish.

test.describe('Team profile form', () => {
  test('team form is prefilled with the saved team', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/team/form/form')
    await expect(page.locator('input[placeholder="请输入球队全称"]')).toHaveValue(
      '测试球队足球俱乐部',
    )
    await expect(page.locator('body')).toContainText('参赛地点')
    await expect(page.locator('body')).toContainText('广东省 深圳市')
    await expect(page.locator('input[placeholder="请输入赛事名称"]')).toHaveValue(
      '深圳城市足球联赛',
    )
    await expect(page.locator('body')).not.toContainText('参赛联赛')
    await expect(page.locator('body')).not.toContainText('自定义比赛')
    await page.locator('input[placeholder="请输入赛事名称"]').scrollIntoViewIfNeeded()
    await page.screenshot({
      path: '.playwright/screenshots/team-participation-info.png',
      fullPage: true,
    })
  })

  test('team can confirm a competition location and save a competition name', async ({ loginAs, request }) => {
    const teamSession = await apiLogin(request, 'team')
    const team = await apiGet<any>(request, teamSession, '/api/v1/teams/me')
    const page = await loginAs('team')
    try {
      await gotoPage(page, '/pages/profile/team/form/form')

      await page.getByText('参赛地点', { exact: true }).click()
      const picker = page.locator('.nut-cascader').last()
      await expect(picker).toBeVisible()
      await picker.locator('.nut-tabs-titles-item').first().click()
      await picker.getByText('福建省', { exact: true }).click()
      await picker.getByText('厦门市', { exact: true }).click()

      const input = page.locator('input[placeholder="请输入赛事名称"]')
      await input.fill('球队参赛信息冒烟测试')
      await page.locator('.nut-button', { hasText: '保存' }).click()
      await expect(page.locator('body')).toContainText('提交成功')
      const updated = await apiGet<any>(request, teamSession, '/api/v1/teams/me')
      expect(updated.competitionLocationProvince).toBe('福建省')
      expect(updated.competitionLocationCity).toBe('厦门市')

      await gotoPage(page, '/pages/profile/team/form/form')
      await expect(page.locator('input[placeholder="请输入赛事名称"]')).toHaveValue(
        '球队参赛信息冒烟测试',
      )
      await expect(page.locator('body')).toContainText('福建省 厦门市')
      await page.locator('input[placeholder="请输入赛事名称"]').scrollIntoViewIfNeeded()
      await page.screenshot({
        path: '.playwright/screenshots/team-location-h5-selection.png',
        fullPage: true,
      })

      await page.getByText('参赛地点', { exact: true }).click()
      await picker.locator('.nut-tabs-titles-item').first().click()
      await picker.getByText('暂不选择', { exact: true }).click()
      await page.locator('input[placeholder="请输入赛事名称"]').fill('')
      await page.locator('.nut-button', { hasText: '保存' }).click()
      await expect(page.locator('body')).toContainText('提交成功')
      await gotoPage(page, '/pages/profile/team/form/form')
      await expect(page.locator('input[placeholder="请输入赛事名称"]')).toHaveValue('')
      const cleared = await apiGet<any>(request, teamSession, '/api/v1/teams/me')
      expect(cleared.competitionLocationProvince).toBeNull()
      expect(cleared.competitionLocationCity).toBeNull()
      expect(cleared.competitionName).toBeNull()
    } finally {
      const restored = await apiPut(request, teamSession, '/api/v1/teams/me', {
        teamName: team.teamName,
        competitionLocationProvince: team.competitionLocationProvince,
        competitionLocationCity: team.competitionLocationCity,
        competitionName: team.competitionName,
      })
      expect(restored.code).toBe(0)
      const adminSession = await apiLogin(request, 'admin')
      const approved = await apiPost(request, adminSession, `/api/v1/admin/teams/${team.id}/audit`, {
        action: 'approve',
      })
      expect(approved.code).toBe(0)
    }
  })

  test('team result page shows the audit-submitted confirmation', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/team/result/result')
    const body = page.locator('body')
    await expect(body).toContainText('信息已提交审核，请等待管理员审核')
    await expect(body).toContainText('返回首页')
  })
})

test.describe('Team jobs', () => {
  test('jobs list shows the team’s published jobs', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/team/jobs/jobs')
    await expect(page.locator('.team-jobs__card').first()).toBeVisible()
    await expect(page.locator('body')).not.toContainText('还没有发布职位')
  })

  test('job applicants list shows the seeded applicant', async ({ loginAs, request }) => {
    // Find a job that actually has applications, via the API.
    const session = await apiLogin(request, 'team')
    const mine = await apiGet<{ items: any[] }>(
      request,
      session,
      '/api/v1/team-members/mine',
    )
    const teamId = mine.items[0].teamId
    const jobs = await apiGet<{ items: any[] }>(
      request,
      session,
      `/api/v1/jobs/mine/list?teamId=${teamId}`,
    )
    const jobWithApps =
      jobs.items.find((j) => (j._count?.applications ?? 0) > 0) ?? jobs.items[0]

    const page = await loginAs('team')
    await gotoPage(page, `/pages/profile/team/job-applicants/job-applicants?jobId=${jobWithApps.id}`)
    await expect(page.locator('body')).toContainText('测试球员')
  })
})

test.describe('Team identities & invite', () => {
  test('identities page lists the owned team', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/team/identities/identities')
    const body = page.locator('body')
    await expect(body).toContainText('测试球队足球俱乐部')
    await expect(body).toContainText('成员管理')
  })

  test('invite page renders its sections and gates submit until a player is picked', async ({
    loginAs,
  }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/team/invite/invite')
    const body = page.locator('body')
    await expect(body).toContainText('邀请球队')
    await expect(body).toContainText('搜索球员')
    await expect(body).toContainText('成员角色')
    // Submit is disabled (NutUI marks it via class) until a player is selected.
    await expect(page.locator('.nut-button', { hasText: '邀请' })).toHaveClass(
      /nut-button-disabled/,
    )
  })
})

test.describe('Team job form — publish (end-to-end)', () => {
  test('rejects publish with no position selected', async ({ loginAs }) => {
    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/team/job-form/job-form')
    await expect(page.locator('body')).toContainText('发布球队')
    await page.locator('input[placeholder="如：中后卫 · 2024赛季"]').fill('冒烟测试职位')
    await page.locator('input[placeholder="1-20"]').fill('1')
    await page.locator('.nut-button', { hasText: '发布' }).click()
    await expect(page.locator('body')).toContainText('请选择招募位置')
  })

  test('publishes a new job and returns to the previous page', async ({ loginAs, request }) => {
    const session = await apiLogin(request, 'team')
    const mine = await apiGet<{ items: any[] }>(request, session, '/api/v1/team-members/mine')
    const teamId = mine.items[0].teamId

    const page = await loginAs('team')
    await gotoPage(page, '/pages/profile/team/job-form/job-form')
    await expect(page.locator('body')).toContainText('发布球队')

    const title = `冒烟测试职位 ${Date.now()}`
    await page.locator('input[placeholder="如：中后卫 · 2024赛季"]').fill(title)

    // Open the position multi-picker and select the first option.
    await page.getByText('招募位置').click()
    const checkbox = page.locator('.nut-checkbox').first()
    await checkbox.waitFor({ state: 'visible' })
    await checkbox.click()
    await page.getByText('确定', { exact: true }).click()

    await page.locator('input[placeholder="1-20"]').fill('1')
    await page.locator('.nut-button', { hasText: '发布' }).click()
    await expect(page.locator('body')).toContainText('发布成功')

    // Confirm the job was persisted, then clean it up to keep the suite idempotent.
    const jobs = await apiGet<{ items: any[] }>(
      request,
      session,
      `/api/v1/jobs/mine/list?teamId=${teamId}`,
    )
    const created = jobs.items.find((j) => j.title === title)
    expect(created, 'newly published job should exist via the API').toBeTruthy()
    await apiDel(request, session, `/api/v1/jobs/${created.id}`)
  })
})
