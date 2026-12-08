import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  load: { current: undefined as ((options: Record<string, string>) => Promise<void>) | undefined },
  share: { current: undefined as (() => { imageUrl?: string }) | undefined },
  timeline: { current: undefined as (() => { title: string; imageUrl?: string }) | undefined },
  show: { current: undefined as (() => void) | undefined },
  resize: { current: undefined as (() => void) | undefined },
  auth: { userType: 1 },
  storage: new Map<string, string>(),
  getMyPlayer: vi.fn(),
  getPlayerById: vi.fn(),
  patchMyPlayer: vi.fn(),
  getMyTeam: vi.fn(),
  getTeamById: vi.fn(),
  drawStatusCard: vi.fn(),
  getCardImagePath: vi.fn(),
  chooseImage: vi.fn(),
  uploadFile: vi.fn(),
  showToast: vi.fn(),
  showShareImageMenu: vi.fn(),
  previewImage: vi.fn(),
  canIUse: vi.fn(),
  canvasWidth: { current: 357 },
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    chooseImage: mocks.chooseImage, showToast: mocks.showToast,
    showShareImageMenu: mocks.showShareImageMenu, previewImage: mocks.previewImage, canIUse: mocks.canIUse,
    nextTick: (callback: () => void) => callback(),
    createSelectorQuery: () => ({ select: () => ({ boundingClientRect: (callback: (rect: { width: number }) => void) => ({ exec: () => callback({ width: mocks.canvasWidth.current }) }) }) }),
    getStorageSync: (key: string) => mocks.storage.get(key),
    setStorageSync: (key: string, value: string) => mocks.storage.set(key, value),
  },
  useDidShow: (callback: typeof mocks.show.current) => { mocks.show.current = callback },
  useResize: (callback: typeof mocks.resize.current) => { mocks.resize.current = callback },
  useLoad: (callback: typeof mocks.load.current) => { mocks.load.current = callback },
  useShareAppMessage: (callback: typeof mocks.share.current) => { mocks.share.current = callback },
  useShareTimeline: (callback: typeof mocks.timeline.current) => { mocks.timeline.current = callback },
}))
vi.mock('@tarojs/components', () => ({ View: 'div', Text: 'span', Image: 'img', Canvas: 'canvas' }))
vi.mock('@nutui/nutui-react-taro', () => ({
  Button: (props: { children?: React.ReactNode; onClick?: () => void; disabled?: boolean }) =>
    React.createElement('button', { onClick: props.onClick, disabled: props.disabled }, props.children),
  Switch: ({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) =>
    React.createElement('button', { onClick: () => onChange(!checked), 'data-switch': true }, String(checked)),
}))
vi.mock('@/services/team.service', () => ({ getMyTeam: mocks.getMyTeam, getTeamById: mocks.getTeamById }))
vi.mock('@/services/player.service', () => ({
  getMyPlayer: mocks.getMyPlayer,
  getPlayerById: mocks.getPlayerById,
  patchMyPlayer: mocks.patchMyPlayer,
}))
vi.mock('@/services/card.service', () => ({
  getCardTemplates: vi.fn().mockResolvedValue([{ id: 1, configJson: {} }]),
}))
vi.mock('@/services/file.service', () => ({ uploadFile: mocks.uploadFile }))
vi.mock('@/utils/canvas', () => ({
  drawStatusCard: mocks.drawStatusCard,
  getCardImagePath: mocks.getCardImagePath,
}))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (url: string) => url }))
vi.mock('@/utils/guestGuard', () => ({ useGuestGuard: () => ({ checkGuest: async () => false }) }))
vi.mock('@/components/tifo-empty/tifo-empty', () => ({ default: ({ description }: { description: string }) => React.createElement('div', null, description) }))
vi.mock('@/stores/auth', () => ({ authStore: { getState: () => mocks.auth } }))

describe('CardPreviewPage poster photo', async () => {
  vi.stubEnv('TARO_ENV', 'weapp')
  const { default: CardPreviewPage } = await import('./preview')
  vi.unstubAllEnvs()
  const { DEFAULT_FIELDS, DEFAULT_TEAM_FIELDS } = await import('./field-storage')
  const { getCardTemplates } = await import('@/services/card.service')
  const player = { id: 7, realName: '测试球员', posterPhotoUrl: '/uploads/poster.png', auditStatus: 1 }
  const team = { id: 9, teamName: '测试球队', logoUrl: '/uploads/logo.png', galleryUrls: ['/uploads/team.png'] }
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    vi.useFakeTimers()
    mocks.auth.userType = 1
    mocks.canvasWidth.current = 357
    mocks.storage.clear()
    mocks.getMyPlayer.mockResolvedValue(player)
    mocks.getPlayerById.mockResolvedValue(player)
    mocks.patchMyPlayer.mockReset().mockResolvedValue(player)
    mocks.getMyTeam.mockReset().mockResolvedValue(team)
    mocks.getTeamById.mockReset().mockResolvedValue(team)
    mocks.drawStatusCard.mockReset().mockResolvedValue(1200)
    mocks.getCardImagePath.mockResolvedValue('original-card.png')
    mocks.canIUse.mockReturnValue(true)
    mocks.showShareImageMenu.mockResolvedValue({})
    mocks.previewImage.mockResolvedValue({})
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.removeChild(container)
    vi.useRealTimers()
  })

  async function render(options: Record<string, string> = { templateId: '1' }) {
    act(() => root.render(React.createElement(CardPreviewPage)))
    await act(async () => {
      await mocks.load.current?.(options)
      await vi.advanceTimersByTimeAsync(300)
    })
  }

  function removeButton() {
    return Array.from(container.querySelectorAll('button')).find((button) => button.textContent === '删除照片')!
  }

  it.each([1, 2])('opens My from the image-message link for identity %s', async (userType) => {
    mocks.auth.userType = userType
    await render()
    const button = Array.from(container.querySelectorAll('button')).find((item) => item.textContent === '转发到微信')!
    await act(async () => button.click())
    expect(mocks.showShareImageMenu).toHaveBeenCalledWith({ path: 'original-card.png', entrancePath: '/pages/profile/profile' })
    expect(mocks.previewImage).not.toHaveBeenCalled()
  })

  it.each([
    { userType: 1, title: '测试球员的球员状态图 · 找踢 Find Team' },
    { userType: 2, title: '测试球队的球队状态图 · 踢否 TiFo' },
  ])('shares the rendered card to Moments with the default entry for identity $userType', async ({ userType, title }) => {
    mocks.auth.userType = userType
    await render()
    expect(mocks.timeline.current?.()).toEqual({ title, imageUrl: 'original-card.png' })
  })

  it('persists removal, redraws the empty photo, and refreshes the share image', async () => {
    await render()
    mocks.getCardImagePath.mockResolvedValue('card-without-photo.png')

    await act(async () => removeButton().click())

    expect(mocks.patchMyPlayer).toHaveBeenCalledWith({ posterPhotoUrl: '' })
    expect(mocks.drawStatusCard).toHaveBeenLastCalledWith('playerCard', { kind: 'player', profile: { ...player, posterPhotoUrl: '' }, fields: DEFAULT_FIELDS }, {})
    expect(container.querySelector('.card-preview__photo-thumb')).toBeNull()
    expect(container.textContent).toContain('上传后展示在卡片右上角')
    expect(mocks.share.current?.().imageUrl).toBe('card-without-photo.png')
    expect(mocks.timeline.current?.().imageUrl).toBe('card-without-photo.png')
    expect(mocks.chooseImage).not.toHaveBeenCalled()
  })

  it('retains the original photo and share image when deletion fails', async () => {
    await render()
    mocks.patchMyPlayer.mockRejectedValue(new Error('删除失败'))

    await act(async () => removeButton().click())

    expect(container.querySelector('img')?.getAttribute('src')).toBe(player.posterPhotoUrl)
    expect(removeButton().disabled).toBe(false)
    expect(mocks.drawStatusCard).toHaveBeenCalledTimes(1)
    expect(mocks.share.current?.().imageUrl).toBe('original-card.png')
    expect(mocks.showToast).toHaveBeenCalledWith({ title: '删除失败', icon: 'none' })
  })

  it('blocks duplicate removal and photo replacement while saving', async () => {
    await render()
    let finish!: () => void
    mocks.patchMyPlayer.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve }))
    const button = removeButton()

    act(() => {
      button.click()
      button.click()
      container.querySelector('img')?.click()
    })

    expect(mocks.patchMyPlayer).toHaveBeenCalledTimes(1)
    expect(mocks.chooseImage).not.toHaveBeenCalled()
    expect(button.disabled).toBe(true)
    await act(async () => finish())
  })

  it('hides upload and deletion controls on a read-only preview', async () => {
    await render({ templateId: '1', playerId: '7' })

    expect(container.querySelector('.card-preview__photo')).toBeNull()
    expect(mocks.getPlayerById).toHaveBeenCalledWith(7)
    expect(mocks.getMyPlayer).not.toHaveBeenCalled()
  })

  it('renders the owned team and keeps team preferences separate from player preferences', async () => {
    mocks.auth.userType = 2
    const playerPreferences = JSON.stringify({ metrics: false })
    mocks.storage.set('tifo_status_card_fields', playerPreferences)
    await render()
    expect(mocks.getMyTeam).toHaveBeenCalledOnce()
    expect(mocks.getMyPlayer).not.toHaveBeenCalled()
    expect(container.querySelector('.card-preview__photo')).toBeNull()
    const contact = Array.from(container.querySelectorAll('.card-preview__field')).find((item) => item.textContent?.includes('社交二维码'))!
    await act(async () => (contact.querySelector('button') as HTMLButtonElement).click())
    expect(mocks.drawStatusCard).toHaveBeenLastCalledWith('playerCard', { kind: 'team', profile: team, fields: { ...DEFAULT_TEAM_FIELDS, contact: false } }, {})
    expect(JSON.parse(mocks.storage.get('tifo_team_status_card_fields')!).contact).toBe(false)
    expect(mocks.storage.get('tifo_status_card_fields')).toBe(playerPreferences)
  })

  it('sets explicit preview height from its actual width and adjusts when the trophy wall is hidden', async () => {
    mocks.auth.userType = 2
    mocks.canvasWidth.current = 320
    mocks.getMyTeam.mockResolvedValue({ ...team, trophyWallUrls: ['/uploads/trophy.png'] })
    mocks.drawStatusCard.mockImplementation(async (_id, subject) => subject.fields.trophyWall ? 1500 : 1200)
    await render()
    expect(container.querySelector('canvas')?.style.height).toBe('640px')
    mocks.canvasWidth.current = 280
    await act(async () => { mocks.resize.current?.() })
    expect(container.querySelector('canvas')?.style.height).toBe('560px')
    const trophy = Array.from(container.querySelectorAll('.card-preview__field')).find((item) => item.textContent?.includes('最多三张奖杯图片'))!
    await act(async () => (trophy.querySelector('button') as HTMLButtonElement).click())
    expect(container.querySelector('canvas')?.style.height).toBe('448px')
  })

  it('uses the rendered player height and shrinks after long highlights are hidden', async () => {
    mocks.canvasWidth.current = 300
    mocks.drawStatusCard.mockImplementation(async (_id, subject) => subject.fields.highlights ? 2100 : 1200)
    await render()
    expect(container.querySelector('canvas')?.style.height).toBe('840px')
    const highlights = Array.from(container.querySelectorAll('.card-preview__field')).find((item) => item.textContent?.includes('高光履历'))!
    await act(async () => (highlights.querySelector('button') as HTMLButtonElement).click())
    expect(container.querySelector('canvas')?.style.height).toBe('480px')
  })

  it('opens a team link as a read-only preview from player identity using default fields', async () => {
    mocks.storage.set('tifo_team_status_card_fields', JSON.stringify({ contact: false }))
    await render({ teamId: '9' })
    expect(mocks.getTeamById).toHaveBeenCalledWith(9)
    expect(mocks.getMyTeam).not.toHaveBeenCalled()
    expect(mocks.getMyPlayer).not.toHaveBeenCalled()
    expect(mocks.drawStatusCard).toHaveBeenLastCalledWith('playerCard', { kind: 'team', profile: team, fields: DEFAULT_TEAM_FIELDS }, {})
    expect(container.querySelector('.card-preview__fields')).toBeNull()
    expect(container.querySelector('.card-preview__photo')).toBeNull()
  })

  it('exposes and persists each team name switch independently', async () => {
    mocks.auth.userType = 2
    await render()
    const field = (label: string) => Array.from(container.querySelectorAll('.card-preview__field')).find((item) => item.querySelector('.card-preview__field-label')?.textContent === label)!
    await act(async () => (field('球队简称').querySelector('button') as HTMLButtonElement).click())
    expect(JSON.parse(mocks.storage.get('tifo_team_status_card_fields')!)).toMatchObject({ teamShortName: false, teamName: true })
    await act(async () => (field('球队名称').querySelector('button') as HTMLButtonElement).click())
    expect(JSON.parse(mocks.storage.get('tifo_team_status_card_fields')!)).toMatchObject({ teamShortName: false, teamName: false })
    expect(mocks.drawStatusCard).toHaveBeenLastCalledWith('playerCard', { kind: 'team', profile: team, fields: { ...DEFAULT_TEAM_FIELDS, teamShortName: false, teamName: false } }, {})
    expect(container.textContent).not.toContain('主场')
  })

  it.each([{ teamId: '0' }, { teamId: 'bad' }, { teamId: '1.5' }, { teamId: '9', playerId: '7' }] as Array<Record<string, string>>)('rejects invalid or ambiguous card parameters %j', async (options) => {
    await render(options)
    expect(container.textContent).toContain('状态图参数无效')
    expect(mocks.getMyTeam).not.toHaveBeenCalled()
    expect(mocks.getTeamById).not.toHaveBeenCalled()
    expect(mocks.getMyPlayer).not.toHaveBeenCalled()
  })

  it('does not fall back to the receiver profile when the linked team is inaccessible', async () => {
    mocks.getTeamById.mockRejectedValue(new Error('Forbidden'))
    await render({ teamId: '9' })
    expect(container.textContent).toContain('球队档案不存在或暂不可查看')
    expect(mocks.getMyPlayer).not.toHaveBeenCalled()
    expect(mocks.drawStatusCard).not.toHaveBeenCalled()
  })

  it('shows a missing owned team rather than loading the account player profile', async () => {
    mocks.auth.userType = 2
    mocks.getMyTeam.mockRejectedValue(new Error('not found'))
    await render()
    expect(container.textContent).toContain('请先完善球队档案')
    expect(mocks.getMyPlayer).not.toHaveBeenCalled()
  })

  it('does not substitute the first template when the selected theme is unavailable', async () => {
    await render({ templateId: '999' })
    expect(container.textContent).toContain('所选模板已不可用')
    expect(mocks.drawStatusCard).not.toHaveBeenCalled()
  })

  it('shows an empty-template message without drawing a card', async () => {
    vi.mocked(getCardTemplates).mockResolvedValueOnce([])
    await render()
    expect(container.textContent).toContain('暂无模板')
    expect(mocks.drawStatusCard).not.toHaveBeenCalled()
  })

  it('hides the old card after switching the active identity', async () => {
    await render()
    mocks.auth.userType = 2
    await act(async () => mocks.show.current?.())
    expect(container.textContent).toContain('身份已切换')
    expect(container.querySelector('.card-preview__actions')).toBeNull()
    expect(mocks.share.current?.().imageUrl).toBeUndefined()
    expect(mocks.timeline.current?.().imageUrl).toBeUndefined()
  })

  it('shows a drawing failure without enabling export actions', async () => {
    mocks.drawStatusCard.mockRejectedValue(new Error('draw failed'))
    await render()
    expect(container.textContent).toContain('状态图绘制失败')
    expect(container.querySelector('.card-preview__actions')).toBeNull()
  })
})
