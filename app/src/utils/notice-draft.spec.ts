import { it, expect } from 'vitest'
import { extractNotice, missing } from './notice-draft'
import { fromJob, toJob, kindLabel } from './recruitment'
import { readFileSync } from 'node:fs'
const dict = ['中后卫', '后腰', '中锋', '守门员'].map((name, i) => ({ id: i + 1, name }))
const extract = (s: string) => extractNotice(s, dict, '2026-12-23')
it('maps the uploaded sample to the actual job fields', () => {
  const { values: v } = extract(readFileSync('../server/tools/recruit/demo.txt', 'utf8'))
  expect(missing(v)).toEqual([])
  expect(v).toMatchObject({
    kind: '公开试训',
    headcount: '5',
    positions: [1, 2, 3],
    area: ['江苏省', '南京市'],
    pay: '面议',
    deadline: '2027-01-08',
    start: '2027-01-10',
    end: '2027-01-15',
    stay: '球队承担',
    traffic: '球员自理',
  })
  expect(v.requirements).toContain('优先')
  expect(v.notes).toContain('中后卫2名')
  expect(v.address).toBeUndefined()
})
it('keeps ambiguous or invalid values empty', () => {
  for (const n of ['0', '256', '2-5', '3或4'])
    expect(extract('球员招募\n招募人数：' + n).values.headcount).toBeUndefined()
  const { values } = extract(
    '公开试训\n试训地点：江苏省南京市\n报名截止：2022年2月1日\n招募人数：6\n招募位置：门将2人',
  )
  expect(values.area).toBeUndefined()
  expect(values.headcount).toBeUndefined()
  expect(values.deadline).toBeUndefined()
  expect(values.positions).toEqual([4])
  expect(() => extract('球队：甲\n球队：乙\n公开试训')).toThrow()
  expect(() => extract('试训时间：2027年2月1日\n试训时间：2027年3月1日')).toThrow()
})
it('accepts exported JSON and preserves old job values', () => {
  expect(
    extract(JSON.stringify({ 招募方式: '球员招募', 招募有效期: '长期有效', 招募人数: '若干' })).values,
  ).toMatchObject({ kind: '球员招募', deadline: '长期有效', headcount: '若干人' })
  for (const kind of ['定向招募', '球员选拔', '长期招募', '公开试训']) {
    const v = fromJob({ recruitment: { kind } })
    expect(v.kind).toBe(kindLabel(kind))
    expect(toJob(v).recruitment.kind).toBe(kind)
  }
})
