import { test, expect } from './fixtures'
import { gotoPage, currentRoute } from './helpers/nav'
import { apiGet, apiLogin, firstJob, firstPlayer, firstTeam } from './helpers/api'

// Detail pages (player / team / job) all guard guests via the login modal and
// render real entity data once authenticated. The job "联系" action is the
// apply/contact entry point into the chat room.

test.describe('Detail pages — guest guard', () => {
  test('player detail prompts login for guests', async ({ page }) => {
    await gotoPage(page, '/pages/home/player-detail/detail?id=1')
    await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
  })

  test('team detail prompts login for guests', async ({ page }) => {
    await gotoPage(page, '/pages/home/team-detail/detail?id=1')
    await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
  })

  test('job detail prompts login for guests', async ({ page }) => {
    await gotoPage(page, '/pages/home/job-detail/detail?id=1')
    await expect(page.locator('body')).toContainText('需要登录才能使用该功能')
  })
})

test.describe('Detail pages — authenticated', () => {
  test('player detail renders the player profile', async ({ loginAs, request }) => {
    const session = await apiLogin(request, 'player')
    const player = await firstPlayer(request, session)
    const page = await loginAs('player')
    await gotoPage(page, `/pages/home/player-detail/detail?id=${player.id}`)
    await expect(page.locator('body')).toContainText(player.realName)
  })

  test('player detail shows not-found for a missing id', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/home/player-detail/detail?id=999999')
    await expect(page.locator('body')).toContainText('球员不存在或已删除')
  })

  test('team detail renders the team profile', async ({ loginAs, request }) => {
    const session = await apiLogin(request, 'player')
    const team = await firstTeam(request, session)
    const page = await loginAs('player')
    await gotoPage(page, `/pages/home/team-detail/detail?id=${team.id}`)
    await expect(page.locator('body')).toContainText(team.teamName)
  })

  test('team detail shows participation info only when present', async ({ loginAs, request }) => {
    const session = await apiLogin(request, 'player')
    const teams = await apiGet<{ items: any[] }>(
      request,
      session,
      '/api/v1/teams?page=1&pageSize=100',
    )
    const populated = teams.items.find((team) => team.competitionName)
    const legacy = teams.items.find((team) =>
      !team.competitionLocationProvince &&
      !team.competitionLocationCity &&
      !team.competitionName,
    )
    expect(populated).toBeTruthy()
    expect(legacy).toBeTruthy()

    const page = await loginAs('player')
    await gotoPage(page, `/pages/home/team-detail/detail?id=${populated.id}`)
    await expect(page.locator('body')).toContainText('参赛信息')
    await expect(page.locator('body')).toContainText(populated.competitionName)

    await gotoPage(page, `/pages/home/team-detail/detail?id=${legacy.id}`)
    await expect(page.locator('body')).not.toContainText('参赛信息')
  })

  test('job detail renders and "联系" opens the chat room', async ({
    loginAs,
    request,
  }) => {
    const session = await apiLogin(request, 'player')
    const job = await firstJob(request, session)
    const page = await loginAs('player')
    await gotoPage(page, `/pages/home/job-detail/detail?id=${job.id}`)
    await expect(page.locator('body')).toContainText(job.title)
    await expect(page.locator('body')).toContainText('球队介绍')

    await page.locator('.nut-button', { hasText: '联系' }).click()
    await expect
      .poll(() => currentRoute(page), { timeout: 10_000 })
      .toContain('chat/room')
  })
})
