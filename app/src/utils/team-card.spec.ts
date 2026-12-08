import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CardConfig, TeamProfile } from '@/types'

const mocks = vi.hoisted(() => ({ createSelectorQuery: vi.fn() }))
vi.mock('@tarojs/taro', () => ({ default: { createSelectorQuery: mocks.createSelectorQuery, getSystemInfoSync: () => ({ pixelRatio: 2 }) } }))
vi.mock('./card/draw', async (importOriginal) => ({ ...await importOriginal<typeof import('./card/draw')>(), drawPhoto: vi.fn().mockResolvedValue(undefined) }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (url?: string) => url || '' }))

describe('team status card', async () => {
  const { drawTeamCard, drawStatusCard } = await import('./canvas')
  const { drawPhoto } = await import('./card/draw')
  const config = { bgColor: '#ffffff', titleColor: '#111111', statColor: '#222222' } as CardConfig
  const team = {
    id: 9, userId: 2, teamName: '测试球队', teamShortName: '测试队', logoUrl: '/logo.png',
    foundedYear: 2016, homeStadium: '主场', locationProvince: '广东', locationCity: '深圳',
    registrationTypes: '["学校"]', hasBusinessEntity: true,
    galleryUrls: '["/team-photo.png","/other.png"]', socialQrUrl: '/qr.png',
    competitionName: '城市联赛', competitionLocationProvince: '广东', competitionLocationCity: '深圳',
    description: '球队介绍', businessLicenseUrl: '/private-proof.png',
  } as TeamProfile
  let ctx: any
  let canvas: any
  let textStyles: Array<{ text: string; x: number; y: number; font: string }>

  beforeEach(() => {
    ctx = new Proxy({ measureText: (text: string) => ({ width: text.length * 18 }) } as any, {
      get(target, key) { return target[key] ?? (target[key] = vi.fn()) },
    })
    textStyles = []
    ctx.fillText.mockImplementation((text: string, x: number, y: number) => textStyles.push({ text, x, y, font: ctx.font }))
    canvas = { getContext: () => ctx }
    mocks.createSelectorQuery.mockReturnValue({ select: () => ({ fields: () => ({ exec: (callback: (items: unknown[]) => void) => callback([{ node: canvas }]) }) }) })
  })

  it('uses the right-side logo and QR without a left logo, gallery photo or stadium', async () => {
    await drawTeamCard('team', team, config)
    const texts = ctx.fillText.mock.calls.map((call: any[]) => call[0])
    expect(texts).toContain('测试球队')
    expect(texts).toContain('工商主体')
    expect(texts).toContain('城市联赛')
    expect(texts).not.toContain('/private-proof.png')
    expect(texts).not.toContain('主场')
    expect(vi.mocked(drawPhoto).mock.calls.map((call) => call[2])).toEqual(['/logo.png', '/qr.png'])
    expect(vi.mocked(drawPhoto).mock.calls[0].slice(3, 7)).toEqual([528, 48, 168, 200])
    expect(vi.mocked(drawPhoto).mock.calls[0][9]).toMatchObject({ fit: 'contain', frame: false })
    expect(vi.mocked(drawPhoto).mock.calls[1][9]).toMatchObject({ fit: 'contain', backgroundColor: '#fff' })
    expect(canvas.width).toBe(1500)
    expect(canvas.height).toBe(2400)
  })

  it('respects disabled blocks when drawing a scaled thumbnail', async () => {
    await drawStatusCard('thumb', { kind: 'team', profile: team, fields: { teamShortName: false, teamName: false, basics: false, registration: false, competition: false, description: false, trophyWall: false, contact: false } }, config, 0.2)
    const texts = ctx.fillText.mock.calls.map((call: any[]) => call[0])
    expect(texts).not.toContain('成立年份')
    expect(texts).not.toContain('球队简介')
    expect(texts).not.toContain('社交二维码')
    expect(drawPhoto).toHaveBeenCalledTimes(1)
    expect(canvas.width).toBe(300)
    expect(canvas.height).toBe(480)
  })

  it('keeps maximum-length content above the footer and bounds name/description lines', async () => {
    await drawTeamCard('team', { ...team, teamShortName: '很长的球队简称'.repeat(30), teamName: '很长的球队名称'.repeat(30), description: '很长的球队介绍'.repeat(40), registrationTypes: ['行政区域主体', '俱乐部主体', '民间组织', '学校', '工商主体'] }, config)
    const calls = ctx.fillText.mock.calls as Array<[string, number, number]>
    expect(calls.every(([, , y]) => y <= 1138)).toBe(true)
    const header = calls.filter(([, x, y]) => x === 54 && y >= 94 && y < 200)
    expect(header).toHaveLength(2)
    expect(header.every(([text]) => text.endsWith('...') && ctx.measureText(text).width <= 452)).toBe(true)
    expect(calls.filter(([text]) => text.includes('很长的球队介绍')).length).toBeLessThanOrEqual(4)
  })

  it.each([
    { teamShortName: true, teamName: true, expected: ['测试队', '测试球队'] },
    { teamShortName: true, teamName: false, expected: ['测试队'] },
    { teamShortName: false, teamName: true, expected: ['测试球队'] },
    { teamShortName: false, teamName: false, expected: [] },
  ])('draws the selected names in order without leaving an empty first row: %j', async ({ teamShortName, teamName, expected }) => {
    await drawTeamCard('team', team, config, { fields: { teamShortName, teamName } })
    const header = textStyles.filter(({ x, y }) => x === 54 && y >= 94 && y < 200)
    expect(header.map(({ text }) => text)).toEqual(expected)
    if (header.length) expect(header[0]).toMatchObject({ y: 94, font: 'bold 42px sans-serif' })
    if (header.length === 2) expect(header[1]).toMatchObject({ y: 166, font: '24px sans-serif' })
  })

  it('uses the full name as the main title when the abbreviation is empty', async () => {
    await drawTeamCard('team', { ...team, teamShortName: '  ', logoUrl: '' }, config)
    expect(textStyles.find(({ x, y }) => x === 54 && y === 94)).toMatchObject({ text: '测试球队', font: 'bold 42px sans-serif' })
    expect(textStyles.some(({ x, y }) => x === 54 && y === 166)).toBe(false)
    expect(vi.mocked(drawPhoto).mock.calls[0]).toEqual(expect.arrayContaining(['', expect.objectContaining({ placeholder: '队徽', fit: 'contain' })]))
  })

  it.each([1, 2, 3])('draws all %i trophy images in one uncropped row and expands the card', async (count) => {
    const urls = ['/trophy-1.png', '/trophy-2.png', '/trophy-3.png'].slice(0, count)
    await drawTeamCard('team', { ...team, trophyWallUrls: JSON.stringify(urls), registrationTypes: ['行政区域主体', '俱乐部主体', '民间组织', '学校', '工商主体'], description: '介绍'.repeat(100) }, config)
    const calls = vi.mocked(drawPhoto).mock.calls.slice(1, count + 1)
    expect(calls.map((call) => call[2])).toEqual(urls)
    expect(new Set(calls.map((call) => call[4])).size).toBe(1)
    expect(calls.every((call) => call[9]?.fit === 'contain' && call[9]?.frame === false)).toBe(true)
    expect(calls.map((call) => call[3])).toEqual([54, 272, 490].slice(0, count))
    expect(calls.map((call) => call[5])).toEqual(Array(count).fill(206))
    const last = calls[count - 1]
    expect(last[3] + last[5]).toBeLessThanOrEqual(696)
    const qr = vi.mocked(drawPhoto).mock.calls[count + 1]
    expect(qr[4]).toBeGreaterThan(last[4] + last[6])
    expect(qr[4] + qr[6]).toBeLessThan(1438)
    expect(canvas.height).toBe(3000)
    expect(ctx.fillText).toHaveBeenLastCalledWith('找踢Find Team · 让球员看见你', 375, 1438)
  })

  it('hides the trophy wall without changing the standard height when disabled', async () => {
    await drawTeamCard('team', { ...team, trophyWallUrls: ['/trophy.png'] }, config, { fields: { trophyWall: false } })
    expect(vi.mocked(drawPhoto).mock.calls.map((call) => call[2])).toEqual(['/logo.png', '/qr.png'])
    expect(canvas.height).toBe(2400)
    expect(ctx.fillText.mock.calls.map((call: any[]) => call[0])).not.toContain('奖杯墙')
  })

  it('uses the expanded height for a trophy-wall thumbnail', async () => {
    await drawTeamCard('thumb', { ...team, trophyWallUrls: ['/trophy.png'] }, config, { scale: 0.2 })
    expect(canvas.width).toBe(300)
    expect(canvas.height).toBe(600)
  })

  it('renders useful placeholders for incomplete team profiles', async () => {
    await drawTeamCard('team', { id: 1, registrationTypes: [], galleryUrls: [], locationProvince: '' } as unknown as TeamProfile, config)
    expect(ctx.fillText.mock.calls.map((call: any[]) => call[0])).toContain('未命名球队')
    expect(ctx.fillText.mock.calls.map((call: any[]) => call[0])).toContain('赛事待完善')
    expect(drawPhoto).toHaveBeenLastCalledWith(expect.anything(), canvas, '', 54, expect.any(Number), 148, 148, 0, expect.anything(), expect.objectContaining({ placeholder: '暂无二维码' }))
  })
})
