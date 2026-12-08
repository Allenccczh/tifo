import { test, expect } from './fixtures'
import { gotoPage } from './helpers/nav'
import { apiLogin } from './helpers/api'

// Chat covers the authenticated conversation list, a real two-party websocket
// round-trip (player <-> team, driven in two independent browser contexts), and
// the reply-gate that blocks a sender from spamming before the counterpart
// replies.

test.describe('Chat list', () => {
  test('authenticated chat list renders past the guest guard', async ({ loginAs }) => {
    const page = await loginAs('player')
    await gotoPage(page, '/pages/chat/list/list')
    await expect(page.locator('body')).not.toContainText('需要登录才能使用该功能')
    // The bottom tabbar is part of the real (authenticated) chat list screen.
    await expect(page.locator('.nut-tabbar')).toBeVisible()
  })
})

test.describe('Two-party realtime chat', () => {
  test('messages and read receipts are delivered over the websocket', async ({ loginAs, request }) => {
    const playerSession = await apiLogin(request, 'player')
    const teamSession = await apiLogin(request, 'team')

    const playerPage = await loginAs('player')
    const teamPage = await loginAs('team')

    // Capture the chat websocket handshake so we don't send before either side
    // is subscribed (otherwise a pushed message can be missed).
    const playerWs = playerPage.waitForEvent('websocket').catch(() => null)
    const teamWs = teamPage.waitForEvent('websocket').catch(() => null)

    await gotoPage(playerPage, `/pages/chat/room/room?targetId=${teamSession.userId}`)
    await gotoPage(teamPage, `/pages/chat/room/room?targetId=${playerSession.userId}`)
    await Promise.all([playerWs, teamWs])

    const playerInput = playerPage.locator('textarea').first()
    const teamInput = teamPage.locator('textarea').first()

    // At most one side can be reply-gated; send from whichever side is enabled
    // first so a poisoned conversation from a previous run self-heals.
    const teamEnabled = await teamInput.isEnabled()
    const first = teamEnabled
      ? { from: teamPage, input: teamInput, to: playerPage, tag: 'team→player' }
      : { from: playerPage, input: playerInput, to: teamPage, tag: 'player→team' }
    const second = teamEnabled
      ? { from: playerPage, input: playerInput, to: teamPage, tag: 'player→team' }
      : { from: teamPage, input: teamInput, to: playerPage, tag: 'team→player' }

    const send = async (
      ctx: { from: typeof playerPage; input: typeof playerInput; to: typeof playerPage; tag: string },
    ) => {
      const text = `${ctx.tag} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      await expect(ctx.input).toBeEnabled()
      await ctx.input.fill(text)
      await ctx.from.locator('.nut-button', { hasText: '发送' }).click()
      await expect(ctx.from.locator('body')).toContainText(text)
      // Delivered to the counterpart context in real time.
      await expect(ctx.to.locator('body')).toContainText(text, { timeout: 15_000 })
    }

    await send(first)
    // The reply lifts any gate on the first sender.
    await send(second)

    // Keep the team's room mounted but hidden behind the player-detail page.
    // Messages received while hidden must remain unread until the room is shown.
    await teamPage.locator('.chat-room__header').click()
    await expect(teamPage).toHaveURL(/player-detail/)

    const unreadTexts = [
      `receipt unread 1 ${Date.now()}`,
      `receipt unread 2 ${Date.now()}`,
    ]
    for (const text of unreadTexts) {
      await expect(playerInput).toBeEnabled()
      await playerInput.fill(text)
      await playerPage.locator('.nut-button', { hasText: '发送' }).click()
      await expect(playerPage.locator('body')).toContainText(text)
    }

    const receipt = playerPage.locator('.chat-room__receipt')
    await expect(receipt).toHaveCount(1)
    await expect(receipt).toHaveText('未读')
    await receipt.scrollIntoViewIfNeeded()
    await playerPage.screenshot({ path: '.playwright/screenshots/chat-unread-receipt.png', fullPage: true })

    await teamPage.goBack()
    await expect(teamPage.locator('.chat-room')).toBeVisible()
    await expect(teamPage.locator('body')).toContainText(unreadTexts[1])
    await expect(receipt).toHaveText('已读', { timeout: 15_000 })

    // Persisted readAt restores the status after a full page refresh.
    await playerPage.reload()
    const restoredReceipt = playerPage.locator('.chat-room__receipt')
    await expect(restoredReceipt).toHaveText('已读')
    await restoredReceipt.scrollIntoViewIfNeeded()
    await expect(restoredReceipt).toBeInViewport()
    await playerPage.screenshot({ path: '.playwright/screenshots/chat-read-receipt.png', fullPage: true })
  })
})

test.describe('Reply gate', () => {
  test('a sender is gated until the counterpart replies', async ({ loginAs, request }) => {
    // Chat to the admin account, who never replies — so once the player has sent
    // a text the gate stays engaged deterministically across runs.
    const adminSession = await apiLogin(request, 'admin')
    const page = await loginAs('player')
    await gotoPage(page, `/pages/chat/room/room?targetId=${adminSession.userId}`)

    const input = page.locator('textarea').first()
    if (await input.isEnabled()) {
      await input.fill(`gate probe ${Date.now()}`)
      await page.locator('.nut-button', { hasText: '发送' }).click()
    }
    await expect(input).toHaveAttribute('placeholder', '等待对方回复后才能继续聊天')
  })
})
