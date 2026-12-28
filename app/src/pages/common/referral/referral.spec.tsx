import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let didShowCb: (() => void) | undefined
let shareAppMessageCb: (() => Record<string, unknown>) | undefined
let shareTimelineCb: (() => Record<string, unknown>) | undefined
const setClipboardDataMock = vi.fn((..._args: unknown[]) => Promise.resolve())
const showToastMock = vi.fn()
const navigateToMock = vi.fn()
const getReferralTasksMock = vi.fn()
const claimReferralRewardMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    setClipboardData: (...a: unknown[]) => setClipboardDataMock(...a),
    showToast: (...a: unknown[]) => showToastMock(...a),
    navigateTo: (...a: unknown[]) => navigateToMock(...a),
  },
  useDidShow: (cb: () => void) => { didShowCb = cb },
  useLoad: vi.fn(),
  useUnload: vi.fn(),
  useShareAppMessage: (cb: () => Record<string, unknown>) => { shareAppMessageCb = cb },
  useShareTimeline: (cb: () => Record<string, unknown>) => { shareTimelineCb = cb },
}))

vi.mock('@tarojs/components', () => ({
  View: (props: { children?: React.ReactNode; className?: string }) =>
    React.createElement('div', { className: props.className }, props.children),
  Text: (props: { children?: React.ReactNode; className?: string }) =>
    React.createElement('span', { className: props.className }, props.children),
  Image: (props: { className?: string; src?: string; showMenuByLongpress?: boolean; onError?: () => void }) =>
    React.createElement('img', {
      className: props.className,
      src: props.src,
      'data-longpress-menu': props.showMenuByLongpress ? 'true' : undefined,
      onError: props.onError,
    }),
  Button: (props: { children?: React.ReactNode; className?: string; disabled?: boolean; onClick?: () => void }) =>
    React.createElement(
      'button',
      { className: props.className, disabled: props.disabled, onClick: props.onClick },
      props.children,
    ),
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Popup: (props: { visible?: boolean; children?: React.ReactNode; onClose?: () => void }) =>
    props.visible
      ? React.createElement(
          'div',
          { 'data-testid': 'reward-popup' },
          React.createElement('button', { 'data-testid': 'popup-close', onClick: props.onClose }, 'close'),
          props.children,
        )
      : null,
}))

vi.mock('@/utils/request', () => ({
  resolveFileUrl: (path?: string) => path ? `https://test.example${path}` : '',
}))

vi.mock('@/services/referral.service', () => ({
  getReferralTasks: (...a: unknown[]) => getReferralTasksMock(...a),
  claimReferralReward: (...a: unknown[]) => claimReferralRewardMock(...a),
}))

vi.mock('@/stores/auth', () => {
  const state = { token: 'test-token', isGuest: false, userId: 7 }
  return {
    authStore: { getState: () => state },
    useAuthStore: (sel: (s: typeof state) => unknown) => sel(state),
  }
})

vi.mock('@/utils/referral', () => ({
  captureReferralEntryCleanup: () => vi.fn(),
  referralSharePath: (id: number | null) => `/pages/common/referral/referral${id ? `?ref=${id}` : ''}`,
  rememberReferralEntry: vi.fn(),
}))

const flush = async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

describe('ReferralPage reward link claiming', async () => {
  const { default: ReferralPage } = await import('./referral')
  let container: HTMLDivElement

  beforeEach(() => {
    didShowCb = undefined
    shareAppMessageCb = undefined
    shareTimelineCb = undefined
    setClipboardDataMock.mockClear()
    showToastMock.mockClear()
    navigateToMock.mockClear()
    getReferralTasksMock.mockReset()
    claimReferralRewardMock.mockReset()
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => { document.body.removeChild(container) })

  const renderAndShow = async () => {
    await act(async () => { createRoot(container).render(React.createElement(ReferralPage)) })
    await act(async () => { didShowCb?.() })
    await flush()
  }

  const initial = {
    invitees: [], page: 1, pages: 1,
    invitedCount: 8, qualifiedCount: 5, claimedCount: 0, claimableCount: 5,
    rewardLimit: 10, tasks: { playerScore: true }, rewards: [],
  }
  const reward = (sequence: number) => ({
    sequence, claimedAt: '2026-12-11T08:00:00.000Z',
    rewardUrl: `https://example.com/redeem/${sequence}`, rewardNote: '首批兑换券',
  })

  it('switches between ten direct friends locally and preserves the selection after claiming', async () => {
    const invitees = Array.from({ length: 10 }, (_, i) => ({
      number: i + 1, nickname: i ? null : '😀小林', avatarUrl: i ? null : '/uploads/lin.png',
      unavailable: false, qualified: i === 0,
      teamCreated: i !== 1, jobPublished: i !== 1, review: i === 0 ? 'approved' : i === 1 ? 'none' : 'pending',
    }))
    getReferralTasksMock.mockResolvedValue({ ...initial, invitees, invitedCount: 10 })
    await renderAndShow()
    const detail = () => container.querySelector('.invitee-detail')?.textContent
    const options = container.querySelectorAll<HTMLButtonElement>('.invitees__option')
    expect(options).toHaveLength(10)
    expect(detail()).toContain('小林')
    const selectedAvatar = () => container.querySelector<HTMLImageElement>('.invitee-detail img')
    expect(options[0].querySelector('img')?.src).toBe('https://test.example/uploads/lin.png')
    expect(selectedAvatar()?.src).toBe('https://test.example/uploads/lin.png')
    act(() => { options[0].querySelector('img')!.dispatchEvent(new Event('error')) })
    expect(options[0].querySelector('.invitee-avatar')?.textContent).toBe('😀')
    expect(detail()).toContain('已通过')
    act(() => options[1].click())
    expect(selectedAvatar()).toBeNull()
    expect(options[1].querySelector('.invitee-avatar')?.textContent).toBe('2')
    expect(detail()).toContain('未创建')
    expect(detail()).toContain('未发布')
    act(() => options[9].click())
    expect(detail()).toContain('好友 10')
    expect(detail()).toContain('审核中')
    expect(getReferralTasksMock).toHaveBeenCalledOnce()
    const result = { ...initial, invitedCount: 11, grantedCount: 1, claimedCount: 1, claimableCount: 0, rewards: [reward(1)] }
    claimReferralRewardMock.mockResolvedValue(result)
    getReferralTasksMock.mockResolvedValue({ ...result, pages: 2, invitees })
    await act(async () => container.querySelector<HTMLButtonElement>('.referral-reward__button')!.click())
    expect(detail()).toContain('好友 10')
    expect(container.querySelector('.invitees__pages')?.textContent).toContain('1/2')
  })

  it('pages past the first ten and keeps an anonymous completed friend visible', async () => {
    const friend = { nickname: null, unavailable: true, qualified: true, teamCreated: true, jobPublished: true, review: 'approved' }
    const page = { ...initial, pages: 2, invitedCount: 11 }
    getReferralTasksMock.mockResolvedValueOnce({ ...page, invitees: [{ ...friend, number: 1 }] })
      .mockRejectedValueOnce(new Error('网络错误'))
      .mockResolvedValueOnce({ ...page, page: 2, invitees: [{ ...friend, number: 11 }] })
    await renderAndShow()
    await act(async () => container.querySelectorAll<HTMLButtonElement>('.invitees__nav')[1].click())
    expect(container.textContent).toContain('点击重试')
    await act(async () => container.querySelector<HTMLButtonElement>('.referral-share')!.click())
    expect(getReferralTasksMock).toHaveBeenLastCalledWith(2)
    expect(container.querySelector('.invitee-detail')?.textContent).toContain('好友 11')
    expect(container.querySelector('.invitees__option')?.textContent).toContain('已达标')
    expect(container.querySelectorAll<HTMLButtonElement>('.invitees__nav')[1].disabled).toBe(true)
  })

  it('shows retry instead of rendering a legacy single-reward response', async () => {
    getReferralTasksMock.mockResolvedValue({ claimed: false, completedCount: 1, total: 3 })
    await renderAndShow()
    expect(container.textContent).toContain('拉新进度加载失败，点击重试')
    expect(container.querySelector('.referral-reward__button')).toBeNull()
  })

  it('shows actual counts and keeps the rules independent of progress', async () => {
    getReferralTasksMock.mockResolvedValue({ ...initial, claimedCount: 2, claimableCount: 3, rewards: [reward(1), reward(2)] })
    await renderAndShow()
    const heroImage = container.querySelector<HTMLImageElement>('.referral-hero__image')
    expect(heroImage?.getAttribute('src')).toBeTruthy()
    expect(container.querySelector('.referral-hero__copy')).toBeNull()
    expect(container.querySelector('.referral-hero')?.textContent).toBe('')
    const stats = Array.from(container.querySelectorAll('.referral-progress__stat'), el => el.textContent)
    expect(stats).toEqual(['已邀请8 人', '已完成5 人', '已领取2 杯'])
    expect(container.querySelectorAll('.referral-task__badge')).toHaveLength(3)
    expect(container.querySelector('.referral-card')?.textContent).toContain('每人最多领取 10 份')
    expect(container.querySelectorAll('.referral-progress__segment--filled')).toHaveLength(5)
    expect(container.querySelectorAll('.referral-progress__segment')).toHaveLength(10)
    expect(container.querySelector('.referral-card')?.textContent).not.toMatch(/未完成|已完成|✓/)
    expect(container.textContent).toContain('领取奖励（3 份）')
    expect(container.textContent).toContain('查看已领取奖励（2 份）')
  })

  it('configures friend and timeline sharing with custom referral cover image and inviter params', async () => {
    getReferralTasksMock.mockResolvedValue(initial)
    await renderAndShow()

    expect(shareAppMessageCb?.()).toEqual({
      title: '动动手指，你的星巴克【找踢】包了！',
      path: '/pages/common/referral/referral?ref=7',
      imageUrl: expect.stringContaining('share-cover.jpg'),
    })
    expect(shareTimelineCb?.()).toEqual({
      title: '动动手指，你的星巴克【找踢】包了！',
      query: 'ref=7',
      imageUrl: expect.stringContaining('share-cover.jpg'),
    })
  })

  it('shows official assistant contact below the last rule and toggles the QR popup', async () => {
    getReferralTasksMock.mockResolvedValue(initial)
    await renderAndShow()

    const cardText = container.querySelector('.referral-card')?.textContent ?? ''
    const lastRuleIndex = cardText.indexOf('每人最多领取 10 份。')
    const contactCopy = '如有邀请记录、达标条件、奖励领取等相关疑问，欢迎联系我们。'
    const contactIndex = cardText.indexOf(contactCopy)
    expect(lastRuleIndex).toBeGreaterThan(-1)
    expect(contactIndex).toBeGreaterThan(lastRuleIndex)

    const linkBtn = container.querySelector<HTMLButtonElement>('.referral-contact__link')!
    expect(linkBtn.textContent).toBe('🎧 联系找踢官方助手 ＞')
    expect(container.querySelector('.referral-qr-popup')).toBeNull()

    await act(async () => { linkBtn.click() })
    const qrImage = container.querySelector<HTMLImageElement>('.referral-qr-popup__image')
    expect(qrImage?.getAttribute('src')).toBeTruthy()
    expect(qrImage?.getAttribute('data-longpress-menu')).toBe('true')
    expect(container.querySelector('.referral-qr-popup')?.textContent).toContain('联系找踢官方助手')

    await act(async () => { container.querySelector<HTMLButtonElement>('[data-testid="popup-close"]')!.click() })
    expect(container.querySelector('.referral-qr-popup')).toBeNull()
  })

  it('caps progress at ten and opens the history without claiming', async () => {
    getReferralTasksMock.mockResolvedValue({
      ...initial, invitedCount: 16, qualifiedCount: 12, claimedCount: 10, claimableCount: 0,
      rewards: Array.from({ length: 10 }, (_, i) => reward(i + 1)),
    })
    await renderAndShow()
    expect(container.querySelector('.referral-progress__top')?.textContent).toContain('10 / 10')
    expect(container.textContent).toContain('已达奖励上限')
    expect(container.querySelector<HTMLButtonElement>('.referral-reward__button')!.disabled).toBe(true)
    await act(async () => container.querySelector<HTMLButtonElement>('.referral-reward__history')!.click())
    expect(container.querySelectorAll('.referral-popup__url-box')).toHaveLength(10)
    expect(claimReferralRewardMock).not.toHaveBeenCalled()
  })

  it('claims a link, auto-opens the reward popup, and allows reopening and copying repeatedly', async () => {
    const rewardUrl = reward(2).rewardUrl
    const result = {
      ...initial, grantedCount: 2, claimedCount: 2, claimableCount: 3, rewards: [reward(1), reward(2)],
    }
    getReferralTasksMock.mockResolvedValueOnce(initial).mockResolvedValue(result)
    claimReferralRewardMock.mockResolvedValue(result)

    await renderAndShow()

    const rewardBtn = container.querySelector('.referral-reward__button') as HTMLButtonElement
    expect(rewardBtn.disabled).toBe(false)
    expect(rewardBtn.textContent).toBe('领取奖励（5 份）')

    await act(async () => { rewardBtn.click() })
    await flush()

    expect(claimReferralRewardMock).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-testid="reward-popup"]')?.textContent).toContain(rewardUrl)
    expect(container.querySelector('[data-testid="reward-popup"]')?.textContent).toContain('首批兑换券')

    expect(showToastMock).toHaveBeenCalledWith({ title: '已领取 2 份，剩余 3 份补货后可领', icon: 'none' })
    expect(rewardBtn.textContent).toBe('领取奖励（3 份）')
    // A denied privacy prompt must leave the link available for manual copy or retry.
    const copyBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === '复制兑换链接')!
    setClipboardDataMock.mockRejectedValueOnce(new Error('setClipboardData:fail privacy permission is not authorized'))
    await act(async () => { copyBtn.click() })
    expect(showToastMock).toHaveBeenLastCalledWith({ title: '复制失败，请长按链接手动复制', icon: 'none' })
    expect(container.querySelector('[data-testid="reward-popup"]')?.textContent).toContain(rewardUrl)

    await act(async () => { copyBtn.click() })
    await flush()
    expect(setClipboardDataMock).toHaveBeenCalledWith({ data: rewardUrl })
    expect(showToastMock).toHaveBeenLastCalledWith({ title: '链接已复制，请粘贴到浏览器或微信打开', icon: 'none' })

    const other = container.querySelectorAll<HTMLButtonElement>('.referral-popup__primary')[1]
    await act(async () => other.click())
    expect(setClipboardDataMock).toHaveBeenLastCalledWith({ data: reward(1).rewardUrl })

    // Close popup and reopen repeatedly without calling claim API again
    const closeBtn = container.querySelector('[data-testid="popup-close"]') as HTMLButtonElement
    await act(async () => { closeBtn.click() })
    expect(container.querySelector('[data-testid="reward-popup"]')).toBeNull()

    const reopenBtn = container.querySelector('.referral-reward__history') as HTMLButtonElement
    expect(reopenBtn.disabled).toBe(false)
    expect(reopenBtn.textContent).toBe('查看已领取奖励（2 份）')

    await act(async () => { reopenBtn.click() })
    expect(container.querySelector('[data-testid="reward-popup"]')?.textContent).toContain(rewardUrl)
    expect(claimReferralRewardMock).toHaveBeenCalledTimes(1)
  })

  it('surfaces backend out-of-stock message when claiming fails', async () => {
    getReferralTasksMock.mockResolvedValue(initial)
    claimReferralRewardMock.mockRejectedValue(new Error('奖励暂已领完，请稍后重试或联系客服'))

    await renderAndShow()

    const rewardBtn = container.querySelector('.referral-reward__button') as HTMLButtonElement
    await act(async () => { rewardBtn.click() })
    await flush()

    expect(showToastMock).toHaveBeenCalledWith({
      title: '奖励暂已领完，请稍后重试或联系客服',
      icon: 'none',
    })
    expect(container.querySelector('[data-testid="reward-popup"]')).toBeNull()
  })
})
