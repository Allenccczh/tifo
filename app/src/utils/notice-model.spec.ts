import { it, expect } from 'vitest'
import { modelDraft } from './notice-model'
function parse(key: string, value: any, quote: string, uncertain = false) {
  return modelDraft(quote, [{ id: 2, name: '后腰' }], {
    model: 'fixture',
    cost: null,
    tokens: null,
    items: [{ key, value, quote, uncertain }],
  })
}
it('does not merge trial participants, expenses or trial city into recruitment fields', () => {
  expect(parse('headcount', '20', '参加试训20人').values).toEqual({})
  expect(parse('salaryMin', '500', '试训费500元').values).toEqual({})
  expect(parse('area', ['江苏省', '南京市'], '试训地点南京市').values).toEqual({})
  expect(parse('careerLevel', '必须满足', '中甲经历优先').values).toEqual({})
  expect(parse('height', '180', '身高180可放宽').values).toEqual({})
})
it('maps positions and asks for review', () => {
  expect(parse('positions', ['后腰'], '6号位1人').values.positions).toEqual([2])
  expect(parse('positions', ['后腰'], '6号位1人').confirm.has('positions')).toBe(true)
  expect(parse('kind', '公开试训', '可能公开试训', true).values).toEqual({})
  expect(parse('headcount', '5', '招募5人').values.headcount).toBe('5')
})
it('requires local confirmation of contacts and never grants consent', () => {
  const d = parse('consent', '确认公开以上联系方式', '电话13812345678')
  expect(d.values.consent).toBeUndefined()
  expect(d.confirm.has('phone')).toBe(true)
})

it('保留年龄原文，拒绝推算出生日期和履历误填目标赛事', () => {
  const q = '年龄要求：18至26周岁'
  const r = parse('birth', '指定出生日期范围', q)
  expect(r.values.birth).toBeUndefined()
  expect(r.values.requirements).toBe(q)
  expect(parse('events', ['中乙'], '中乙联赛经历优先').values.events).toBeUndefined()
  expect(parse('height', '175', '最低身高：1 7 5 厘米').values.height).toBe('175')
})

it('uses explicit recruitment coverage and keeps trial locations separate', () => {
  for (const area of [['全国'], ['广东省'], ['上海市'], ['广东省','广州市']]) {
    expect(parse('area', area, '球队所在地：' + area.join('')).values.area).toEqual(area)
  }
  expect(parse('area',['广东省'],'试训地点：广东省').values.area).toBeUndefined()
})
