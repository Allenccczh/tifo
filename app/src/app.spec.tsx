import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Entry = { path: string; query?: Record<string, string> }
const launch = vi.hoisted(() => ({ current: undefined as ((options: Entry) => void) | undefined, show: undefined as ((options?: Entry) => void) | undefined, activity: vi.fn() }))
vi.mock('@tarojs/taro', () => ({
  default: { reLaunch: vi.fn(), redirectTo: vi.fn(), nextTick: vi.fn((callback: () => void) => callback()), setStorageSync: vi.fn(), onNeedPrivacyAuthorization: vi.fn() },
  useLaunch: (callback: typeof launch.current) => { launch.current = callback },
  useDidShow: (callback: typeof launch.show) => { launch.show = callback },
  useDidHide: vi.fn(),
}))
vi.mock('./services/auth.service', () => ({ recordActivity: launch.activity }))
const rehydrate = vi.fn()
let session = { token: null as string | null, isGuest: false }
vi.mock('./stores/auth', () => ({ authStore: { getState: () => ({ ...session, rehydrate }), subscribe: () => vi.fn() } }))
vi.mock('./components/error-boundary/error-boundary', () => ({ default: ({ children }: { children: React.ReactNode }) => children }))

describe('app login entry', async () => {
  vi.stubEnv('TARO_ENV', 'weapp')
  const { default: App } = await import('./app')
  afterAll(() => { vi.unstubAllEnvs() })
  const { getAuthSessionEpoch } = await import('./stores/auth-session')
  const { preserveReferralEntry } = await import('./utils/referral')
  const Taro = (await import('@tarojs/taro')).default
  let container: HTMLDivElement
  let root: Root

  beforeEach(async () => {
    session = { token: null, isGuest: false }
    rehydrate.mockReset()
    launch.activity.mockReset().mockResolvedValue(undefined)
    container = document.createElement('div')
    root = createRoot(container)
    await act(async () => root.render(React.createElement(App, null, 'page')))
  })

  afterEach(async () => { await act(async () => root.unmount()) })

  it('leaves privacy prompts to WeChat so clipboard requests can complete', () => {
    expect(Taro.onNeedPrivacyAuthorization).not.toHaveBeenCalled()
  })

  it.each([
    '',
    'pages/home/home',
    '/pages/home/home',
    'pages/home/player-detail/detail',
    'pages/home/team-detail/detail',
    'pages/home/job-detail/detail',
    'pages/home/agent-detail/detail',
    'pages/home/match-detail/detail',
    'pages/common/referral/referral',
    'pages/common/referral/referral?ref=97',
    'pages/common/about/about',
    'pages/common/terms/terms',
    'pages/common/privacy/privacy',
    'pages/common/introduction/introduction',
    'pages/common/introduction/about',
    'pages/common/contact/contact',
    'pages/profile/profile',
    '/pages/profile/profile',
    'pages/profile/profile?from=1',
  ])('allows an unauthenticated launch directly to public page (%s)', (path) => {
    launch.current?.({ path })
    expect(Taro.reLaunch).not.toHaveBeenCalled()
  })

  it.each([
    'pages/profile/review-result/review-result',
    'pages/chat/room/room',
    'pages/profile/favorites/favorites',
  ])('redirects an unauthenticated launch from protected page %s', (path) => {
    launch.current?.({ path })
    expect(Taro.reLaunch).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
  })

  it('preserves pending profile review route on an unauthenticated protected launch', async () => {
    const { resumeProfileReview } = await import('./utils/profile-review-route')
    launch.current?.({ path: 'pages/profile/review-result/review-result', query: { id: '42' } })
    expect(Taro.reLaunch).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
    expect(resumeProfileReview()).toBe(true)
    expect(Taro.redirectTo).toHaveBeenCalledWith({ url: '/pages/profile/review-result/review-result?id=42' })
  })

  it('restores auth before deciding whether to redirect', () => {
    rehydrate.mockImplementation(() => { session = { token: 'restored', isGuest: false } })
    launch.current?.({ path: 'pages/profile/review-result/review-result' })
    expect(rehydrate).toHaveBeenCalledOnce()
    expect(Taro.reLaunch).not.toHaveBeenCalled()
  })

  it('redirects a guest launching a protected page even if a token is present', () => {
    session = { token: 'guest', isGuest: true }
    launch.current?.({ path: 'pages/chat/room/room' })
    expect(Taro.reLaunch).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
  })

  it('waits for the router to initialize before redirecting a protected launch', () => {
    let nextTick!: () => void
    vi.mocked(Taro.nextTick).mockImplementationOnce((callback) => { nextTick = callback })
    launch.current?.({ path: 'pages/profile/review-result/review-result' })
    expect(Taro.reLaunch).not.toHaveBeenCalled()
    nextTick()
    expect(Taro.reLaunch).toHaveBeenCalledWith({ url: '/pages/profile/profile' })
  })

  it('keeps the referral during an unauthenticated cold launch without forcing login', () => {
    launch.current?.({ path: 'pages/common/referral/referral', query: { ref: '97' } })

    expect(Taro.setStorageSync).toHaveBeenCalledWith('tifo_pending_referrer', 97)
    expect(Taro.reLaunch).not.toHaveBeenCalled()
  })

  it('captures the foreground referral before an activity request can expire the session', async () => {
    session = { token: 'cached', isGuest: false }
    launch.activity.mockImplementationOnce(async () => {
      expect(Taro.setStorageSync).not.toHaveBeenCalled()
      preserveReferralEntry(getAuthSessionEpoch())
      throw new Error('Unauthorized')
    })

    await act(async () => launch.show?.({ path: 'pages/common/referral/referral', query: { ref: '97' } }))

    expect(Taro.setStorageSync).toHaveBeenCalledWith('tifo_pending_referrer', 97)
  })

  it('reports foreground activity only for authenticated non-guest sessions', async () => {
    launch.show?.()
    expect(launch.activity).not.toHaveBeenCalled()
    session = { token: 'valid', isGuest: true }
    launch.show?.()
    expect(launch.activity).not.toHaveBeenCalled()
    session.isGuest = false
    launch.show?.()
    expect(launch.activity).toHaveBeenCalledOnce()
    launch.activity.mockRejectedValueOnce(new Error('offline'))
    await act(async () => launch.show?.())
  })
})
