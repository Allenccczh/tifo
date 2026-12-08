import { afterEach, describe, expect, it, vi } from 'vitest'

async function loadSharing(platform = 'weapp') {
  vi.stubEnv('TARO_ENV', platform)
  vi.resetModules()
  const { hooks } = await import('@tarojs/shared')
  await import('./globalShare')
  return hooks
}

describe('global page sharing', () => {
  afterEach(async () => {
    const { hooks } = await import('@tarojs/shared')
    hooks.off('modifyPageObject')
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('enables both menus, sends friend shares home and keeps the default Moments route query', async () => {
    const hooks = await loadSharing()
    const page: Record<string, any> = {}
    hooks.call('modifyPageObject', page)
    expect(page.onShareAppMessage()).toEqual({ title: '找踢 Find Team', imageUrl: expect.stringContaining('zhaoti-share.png'), path: '/pages/home/home' })
    expect(page.onShareTimeline()).toEqual({ title: '找踢 Find Team', imageUrl: expect.stringContaining('zhaoti.png') })
    expect(page.onShareTimeline()).not.toHaveProperty('query')
  })

  it('preserves page-specific card callbacks and their arguments', async () => {
    const hooks = await loadSharing()
    const friend = vi.fn().mockReturnValue({ title: 'Card', imageUrl: 'card.png', path: '/pages/home/home' })
    const timeline = vi.fn().mockReturnValue({ title: 'Card', imageUrl: 'card.png' })
    const page = { onShareAppMessage: friend, onShareTimeline: timeline }
    hooks.call('modifyPageObject', page)
    const event = { from: 'menu' }
    expect(page.onShareAppMessage(event)).toEqual({ title: 'Card', imageUrl: 'card.png', path: '/pages/home/home' })
    expect(friend).toHaveBeenCalledWith(event)
    expect(page.onShareTimeline()).toEqual({ title: 'Card', imageUrl: 'card.png' })
    expect(page.onShareAppMessage).toBe(friend)
    expect(page.onShareTimeline).toBe(timeline)
  })

  it('adds the missing menu when a page customizes only friend sharing', async () => {
    const hooks = await loadSharing()
    const friend = vi.fn()
    const page: Record<string, any> = { onShareAppMessage: friend }
    hooks.call('modifyPageObject', page)
    expect(page.onShareAppMessage).toBe(friend)
    expect(page.onShareTimeline()).not.toHaveProperty('query')
  })

  it('supplies native callbacks through Taro for both main-package and subpackage pages', async () => {
    await loadSharing()
    const { createPageConfig } = await import('@tarojs/runtime/dist/dsl/common')
    for (const route of ['pages/home/home', 'pages/profile/account/account']) {
      const page = createPageConfig(() => null, route, {}, {})
      expect(page.onShareAppMessage().path).toBe('/pages/home/home')
      expect(page.onShareTimeline()).not.toHaveProperty('query')
    }
  })

  it('does not install native sharing in H5', async () => {
    const hooks = await loadSharing('h5')
    const page = {}
    hooks.call('modifyPageObject', page)
    expect(page).toEqual({})
  })
})
