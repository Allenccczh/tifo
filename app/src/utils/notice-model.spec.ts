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
  expect(()=>parse('height', '180', '身高180可放宽')).toThrow('没有可核对')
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
  expect(()=>parse('height', '175', '最低身高：1 7 5 厘米')).toThrow('没有可核对')
})

it('uses explicit recruitment coverage and keeps trial locations separate', () => {
  for (const area of [['全国'], ['广东省'], ['上海市'], ['广东省','广州市']]) {
    expect(parse('area', area, '球队所在地：' + area.join('')).values.area).toEqual(area)
  }
  expect(parse('area',['广东省'],'试训地点：广东省').values.area).toBeUndefined()
})

it('复杂办公地址只需核对地区，不影响其他字段，也不受字段顺序影响', () => {
  const quote = '地址：江西省赣州市定南县某镇训练基地办公室'
  const items = [
    { key: 'area', value: ['江西省', '赣州市'], quote, uncertain: false },
    { key: 'headcount', value: '3', quote: '招募3人', uncertain: false },
  ]
  for (const ordered of [items, [...items].reverse()]) {
    const draft = modelDraft(quote + '\n招募3人', [], { items: ordered, model: 'fixture', tokens: null, cost: null })
    expect(draft.values.headcount).toBe('3')
    expect(draft.values.area).toBeUndefined()
    expect(draft.warnings.join('')).toContain('待确认')
  }
})

it('按原文区分待选值、费用和户籍，不把出生年份当截止日期', () => {
  const pairs = [
    ['title','怒江队'], ['kind','选拔模式'], ['positions','门将、后卫、中场、前锋进行预报名定岗'],
    ['local','怒江州户籍本土球员'], ['localArea','怒江州户籍本土球员'],
    ['area','怒江州户籍本土球员'], ['venue','怒江州户籍本土球员'],
    ['deadline','1986年1月1日—2010年'], ['gear','自备个人足球装备、护腿板'],
    ['traffic','往返交通、住宿、餐饮 等，均由个人自行承担'], ['trial','选拔地点及日期另行通知'],
  ]
  const draft = modelDraft(pairs.map(p => p[1]).join('\n'), [], {
    model:'fixture', tokens:null, cost:null,
    items:pairs.map(([key,quote]) => ({key,quote,value:quote,uncertain:true})),
  })
  expect(draft.values).toEqual({local:['本地户籍'],gear:'球员自备',traffic:'球员自理',trial:'另行通知'})
  expect(draft.suggestions).toEqual({title:'怒江队球员招募',kind:'公开试训',positions:['位置不限'],localArea:['云南省','怒江傈僳族自治州']})
})
