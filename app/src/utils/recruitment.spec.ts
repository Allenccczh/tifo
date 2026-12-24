import Taro from '@tarojs/taro'
import { vi } from 'vitest'
import { localRecruitment } from './local-recruitment'
import { describe, it, expect } from 'vitest'
import { state, toJob, fromJob, checkForm, positionText, salary, countText, matchJob } from './recruitment'
import { localRequest } from './local-request'
const form = {
  title: '球场测试',
  kind: '定向招募',
  area: ['江苏省', '宿迁市', '宿城区'],
  positions: ['位置不限'],
  headcount: '若干人',
  methods: ['平台内联系'],
}
const request = (path: string, data?: Record<string, unknown>, method = 'GET'): any =>
  localRequest(method, path, data)
describe('招募 V1', () => {
  it('creates, previews, edits and clears without inferred amounts', () => {
    expect(checkForm(form)).toBe('')
    const payload = toJob({
      ...form,
      description: '招募背景',
      requirements: '球员要求',
      deadline: '2027-01-01',
    })
    const j = request('/jobs', payload, 'POST')
    expect(j.id).toBeGreaterThan(100)
    const v = fromJob(request('/jobs/mine/' + j.id))
    expect(toJob(v)).toEqual(payload)
    expect(countText(j)).toBe('若干人')
    expect(positionText(j, [])).toBe('位置不限')
    expect(salary(j)).toBe('')
    const updated = toJob({ ...v, deadline: '长期有效', description: '', title: '新标题' })
    request('/jobs/' + j.id, updated, 'PUT')
    expect(request('/jobs/' + j.id)).toMatchObject({
      deadline: null,
      title: '新标题',
      description: null,
      requirements: '球员要求',
    })
    expect(request('/jobs/search', { positionIds: [3], keyword: '新标题' }, 'POST').total).toBe(1)
    request('/jobs/' + j.id, {}, 'DELETE')
  })
  it('preserves both announcement gaps and separates free trials from accommodation', () => {
    const result = request('/jobs/search', { free: '是', event: '中冠' }, 'POST')
    expect(result.total).toBe(2)
    for (const j of result.items) {
      expect(positionText(j, [])).toBe('位置未注明')
      expect(countText(j)).toBe('人数未注明')
      expect(matchJob(j, { positionIds: [1] })).toBe(false)
      expect(j.recruitment.email).toBeUndefined()
    }
    expect(request('/jobs/52').recruitment.rate).toBe('180元/天')
    expect(request('/jobs/51').recruitment.stay).toBeUndefined()
    expect(request('/jobs/search', { squad: '一线队', kind: '公开试训' }, 'POST').total).toBe(1)
    expect(request('/jobs/1').recruitment).toBeUndefined()
  })
  it('includes deadline day in China and demotes expired jobs', () => {
    const j = { deadline: '2027-01-01' }
    expect(state(j, Date.parse('2026-12-29T10:00:00Z'))).toBe('即将截止')
    expect(state(j, Date.parse('2027-01-01T15:59:59Z'))).toBe('即将截止')
    expect(state(j, Date.parse('2027-01-01T16:00:00Z'))).toBe('已截止')
    expect(state({ recruitment: { longTerm: true } })).toBe('长期有效')
  })
  it('drops hidden fields and requires public consent', () => {
    const hidden = toJob({
      ...form,
      visibility: '仅公开城市',
      venue: form.area,
      address: '不能显示',
      phone: '不能显示',
    })
    expect(JSON.stringify(hidden)).not.toContain('不能显示')
    expect(hidden.recruitment.venue).toHaveLength(2)
    const contact = { ...form, methods: ['邮箱报名'], email: 'a@example.test' }
    expect(checkForm(contact)).toContain('确认')
    expect(checkForm({ ...contact, consent: '确认公开以上联系方式' })).toBe('')
  })
  it.each([
    { headcount: '0' },
    { positions: [] },
    { pay: '金额范围', unit: '月', salaryMin: '300', salaryMax: '100' },
    { fee: '收取试训费用', amount: '-1', feeNote: '说明' },
    { trial: '指定日期范围', start: '2027-02-02', end: '2027-01-01' },
    { birth: '指定出生日期范围', bornFrom: '2000-02-30', bornTo: '2001-01-01' },
  ])('rejects invalid input %o', (patch) => expect(checkForm({ ...form, ...patch })).toBeTruthy())
})

it('重建本地环境后保留编辑结果并保护其他球队数据', () => {
  let snapshot: any
  vi.mocked(Taro.setStorageSync).mockImplementation((_key, data) => {
    snapshot = JSON.parse(JSON.stringify(data))
  })
  vi.mocked(Taro.getStorageSync).mockImplementation(() => snapshot)
  try {
    const boot = () => localRecruitment(
      [{ id: 1, team: { teamName: '旧队' }, status: 'published', title: '原有招募', positions: [1] }],
      { id: 1, teamName: '杭州青岚' },
    )
    const post = boot()('POST', '/jobs', toJob(form)) as any
    boot()('PUT', '/jobs/' + post.id, toJob({ ...form, title: '修改后' }))
    expect(boot()('GET', '/jobs/mine/' + post.id, {})).toMatchObject({ title: '修改后' })
    expect(boot()('GET', '/jobs/1', {})).toMatchObject({ title: '原有招募', positions: [1] })
    expect(() => boot()('PUT', '/jobs/51', toJob(form))).toThrow()
  } finally {
    vi.mocked(Taro.getStorageSync).mockReset()
    vi.mocked(Taro.setStorageSync).mockReset()
  }
})

it('round trips coverage and clears an old city without inventing a district', () => {
  for (const province of ['全国', '广东省', '北京市', '上海市', '天津市', '重庆市']) {
    const value = { ...form, area: [province] }
    expect(checkForm(value)).toBe('')
    const job = toJob(value)
    expect(job.locationCity).toBe('')
    expect(job.recruitment.district).toBeUndefined()
    expect(fromJob(job).area).toEqual([province])
    expect(matchJob(job, { regions: [{province:'广东省', city:'广州市'}] })).toBe(['全国','广东省'].includes(province))
  }
  const city = toJob({...form, area:['广东省','广州市']})
  expect(matchJob(city, {regions:[{province:'广东省',city:'深圳市'}]})).toBe(false)
  expect(fromJob(city).area).toEqual(['广东省','广州市'])
  expect(checkForm({...form,area:[]})).not.toBe('')
  expect(toJob(fromJob(toJob(form))).recruitment.district).toBe('宿城区')
})
