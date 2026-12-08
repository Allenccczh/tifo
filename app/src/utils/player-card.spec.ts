import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CardConfig, PlayerProfile } from '@/types'

const mocks = vi.hoisted(() => ({ createSelectorQuery: vi.fn() }))
vi.mock('@tarojs/taro', () => ({ default: { createSelectorQuery: mocks.createSelectorQuery, getSystemInfoSync: () => ({ pixelRatio: 2 }) } }))
vi.mock('./card/draw', async (importOriginal) => ({ ...await importOriginal<typeof import('./card/draw')>(), drawPhoto: vi.fn().mockResolvedValue(undefined) }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (url?: string) => url || '' }))

describe('player status card layout', async () => {
  const { drawPlayerCard } = await import('./canvas')
  const { careerLabel } = await import('./card/draw')
  const config = { bgColor: '#000000' } as CardConfig
  const player = { realName: '测试球员', residenceLocation: '内蒙古自治区呼和浩特市', height: 180, weight: 75, preferredFoot: '右脚' } as PlayerProfile
  let ctx: any
  let canvas: any

  beforeEach(() => {
    ctx = new Proxy({ measureText: (text: string) => ({ width: [...text].length * 18 }) } as any, {
      get(target, key) { return target[key] ?? (target[key] = vi.fn()) },
    })
    canvas = { getContext: () => ctx }
    mocks.createSelectorQuery.mockReturnValue({ select: () => ({ fields: () => ({ exec: (callback: (items: unknown[]) => void) => callback([{ node: canvas }]) }) }) })
  })

  it('gives the full residence its own row below the three metrics', async () => {
    const height = await drawPlayerCard('player', player, config)
    const texts = ctx.fillText.mock.calls as Array<[string, number, number]>
    const residence = texts.find(([text]) => text === player.residenceLocation)!
    expect(residence).toEqual([player.residenceLocation, 76, 414])
    expect(texts.find(([text]) => text === '常驻地')?.[2]).toBeGreaterThan(texts.find(([text]) => text === '身高')![2])
    expect(canvas.width).toBe(1500)
    expect(canvas.height).toBe(height * 2)
    expect(height).toBeGreaterThanOrEqual(1200)
  })

  it('renders every highlight character and keeps careers and footer below the expanded box', async () => {
    const highlights = ['职业高光'.repeat(100), '业余高光'.repeat(50), '校园高光'.repeat(50)]
    const height = await drawPlayerCard('player', { ...player, proHighlights: [highlights[0]], amateurHighlights: [highlights[1]], campusHighlights: [highlights[2]] }, config)
    const texts = ctx.fillText.mock.calls as Array<[string, number, number]>
    const highlightRows = texts.filter(([, x]) => x === 132)
    expect(highlightRows.map(([text]) => text).join('')).toBe(highlights.map((text, i) => `${['职业', '业余', '校园'][i]} 1：${text}`).join(''))
    expect(highlightRows.every(([text]) => ctx.measureText(text).width <= 520)).toBe(true)
    expect(height).toBeGreaterThan(1200)
    const careersY = texts.find(([text]) => text === '最近履历')![2]
    expect(careersY).toBeGreaterThan(highlightRows[highlightRows.length - 1][2] + 30)
    expect(texts.find(([text]) => text === '暂无履历')![2] + 30).toBeLessThan(height - 62)
    expect(texts[texts.length - 1][2]).toBe(height - 62)
  })

  it('renders more than three highlights in a category without truncating other categories', async () => {
    const entries = ['first', 'second', 'third', 'fourth', 'fifth']
    await drawPlayerCard('player', { ...player, proHighlights: entries, campusHighlights: ['campus'] }, config)
    const text = ctx.fillText.mock.calls.filter(([, x]) => x === 132).map(([value]) => value).join('')
    for (const entry of [...entries, 'campus']) expect(text).toContain(entry)
  })

  it('wraps long residences fully and preserves the existing location precedence', async () => {
    const location = '内蒙古自治区呼和浩特市'.repeat(4)
    await drawPlayerCard('player', { ...player, currentLocations: [location] }, config)
    const texts = ctx.fillText.mock.calls as Array<[string, number, number]>
    const locationRows = texts.filter(([, x, y]) => x === 76 && y >= 414)
    expect(locationRows.length).toBeGreaterThan(1)
    expect(locationRows.map(([text]) => text).join('')).toBe(location)
    expect(texts.find(([text]) => text === '竞技状态')![2]).toBeGreaterThan(locationRows[locationRows.length - 1][2] + 36)
  })

  it.each([1, 0.2])('renders full long career names and keeps the export above the footer at scale %s', async (scale) => {
    const careers = Array.from({ length: 3 }, (_, index) => ({
      teamName: `${index + 1}号北京青年足球俱乐部`.repeat(10), category: 'professional', startDate: '2020-01-01', endDate: '2023-12-31',
    })) as PlayerProfile['careers']
    const height = await drawPlayerCard('player', { ...player, careers }, config, { scale })
    const texts = ctx.fillText.mock.calls as Array<[string, number, number]>
    const rows = texts.filter(([, x]) => x === 108)
    expect(rows.map(([text]) => text).join('')).toBe(careers!.map(careerLabel).join(''))
    expect(rows.every(([text]) => ctx.measureText(text).width <= 560)).toBe(true)
    expect(rows.every(([, , y], index) => index === 0 || y >= rows[index - 1][2] + 30)).toBe(true)
    expect(rows[rows.length - 1][2] + 30).toBeLessThan(height - 62)
    expect(height).toBeGreaterThan(1200)
    expect(canvas.height).toBe(height * 2 * scale)
  })

  it('wraps the latest team fallback and excludes hidden careers from layout height', async () => {
    const latestTeam = '呼和浩特市青年足球训练中心'.repeat(40)
    const height = await drawPlayerCard('player', { ...player, latestTeam }, config)
    const rows = (ctx.fillText.mock.calls as Array<[string, number, number]>).filter(([, x]) => x === 108)
    expect(rows.map(([text]) => text).join('')).toBe(latestTeam)
    expect(height).toBeGreaterThan(1200)
    ctx.fillText.mockClear()
    const hiddenHeight = await drawPlayerCard('player', { ...player, latestTeam }, config, { fields: { careers: false } })
    expect(ctx.fillText.mock.calls.some(([, x]: any[]) => x === 108)).toBe(false)
    expect(hiddenHeight).toBe(1200)
  })

  it('excludes hidden long content from both rendering and thumbnail height', async () => {
    const height = await drawPlayerCard('thumbnail', { ...player, proHighlights: ['很长的高光'.repeat(300)] }, config, { scale: 0.2, fields: { metrics: false, highlights: false } })
    const texts = ctx.fillText.mock.calls as Array<[string, number, number]>
    expect(texts.some(([text]) => text === '常驻地' || text === '高光履历')).toBe(false)
    expect(height).toBe(1200)
    expect(canvas.height).toBe(480)
    expect(canvas.width).toBe(300)
  })
})
