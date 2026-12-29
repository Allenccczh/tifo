import { it, expect } from 'vitest'
import { mergePages } from './pages'
import { extractNotice } from '@/utils/notice-draft'

it('joins consecutive captures', () => {
  expect(mergePages(['甲队\n中锋招募 2人', '中锋招募2人\n报名截止'])).toBe('甲队\n中锋招募 2人\n报名截止')
})
it.each([
  ['关于海城足球俱乐部招募公告\n为加强海城足球俱乐部建设\n海城足球俱乐部'],
  ['海城足球俱乐部招募公告\n招募中锋','海城足球俱乐部公开试训公告\n海城足球俱乐部'],
  ['球队名称：和平足球俱乐部\n试训时间：2027年2月1日','报名说明\n球队名称：和平足球俱乐部\n试训时间：2027年2月1日'],
])('accepts one issuer %s', (...parts) => {
  expect(() => extractNotice(mergePages(parts), [])).not.toThrow()
})
it.each([
  ['球队名称：甲', '球队名称：乙'],
  ['海城足球俱乐部招募公告', '山城足球俱乐部试训公告'],
  ['2027赛季招募公告', '2028赛季招募公告'],
])('retains OCR but stops mixed notices %s', (a,b) => {
  const raw = mergePages([a,b])
  expect(raw).toContain(b)
  expect(() => extractNotice(raw, [])).toThrow('分开')
})
