import { fields, levels, stages, today, type Values } from './recruitment'
import { label, extractNotice, parseNoticeArea } from './notice-draft'
import { citiesByProvince } from '@/data/regions'

type Item = { key: string; value: any; quote: string; uncertain: boolean }
export type Analysis = {
  items: Item[]
  model: string
  currency?: string
  tokens: number | null
  cost: number | null
  error?: string
}
const aliases: Record<string, string[]> = {
  后腰: ['6号位'],
  中前卫: ['8号位'],
  前腰: ['10号位'],
  门将: ['守门员'],
  中后卫: ['中卫'],
}
const sensitive = [
  'otherMethod',
  'phone',
  'wechat',
  'contact',
  'email',
  'methods',
  'visibility',
  'venue',
  'address',
]
const dateOK = (s: string, q: string) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s &&
  s.split('-').every((x) => q.match(/\d+/g)?.some((t) => +t === +x))

export function modelDraft(raw: string, dict: { id: number; name: string }[], result: Analysis) {
  if (!Array.isArray(result.items) || result.items.length > 100) throw Error('模型格式异常')
  const values: Values = {},
    warnings: string[] = [],
    confirm = new Set<string>()
  const tentative = new Set<string>()
  const suggestions: Values = {}
  const hold = (k: string, q: string) => warnings.push(label(k) + '待确认：' + q)
  for (const { key: k, value: v, quote: q, uncertain } of result.items) {
    const f = fields.find((x) => x.key === k)
    if (
      !f ||
      ['consent', 'phone', 'contact', 'wechat', 'email'].includes(k) ||
      typeof q !== 'string' ||
      !q.trim() ||
      q.length > 220 ||
      !raw.includes(q)
    )
      continue
    if ((/^born|^birth/.test(k) && !/出生|年生/.test(q)) || (k === 'events' && /经历|履历/.test(q))) continue
    if (k === 'deadline' && !/截止|有效|长期/.test(q)) continue
    if (['area', 'venue'].includes(k) && /户籍|学籍|籍贯/.test(q)) continue
    if (result.items.filter((x) => x.key === k).length !== 1) {
      hold(k, q)
      continue
    }
    if (uncertain !== false) tentative.add(k)
    let x: any
    const strings =
      Array.isArray(v) &&
      v.length > 0 &&
      v.length <= 30 &&
      v.every((t) => typeof t === 'string' && t.length > 0 && t.length <= 60) &&
      new Set(v).size === v.length
    if (f.type === 'many' && typeof v === 'string' && f.options.includes(v)) x = [v]
    else if (f.type === 'positions' && strings) {
      const ids = v.map(
        (n: string) =>
          dict.find((p) => p.name === n && [n, ...(aliases[n] || [])].some((t) => q.includes(t)))?.id,
      )
      if (v.length === 1 && v[0] === '位置不限' && q.includes('位置不限')) x = v
      else if (ids.every(Number.isInteger)) x = ids
      if (/[681]0?号位/.test(q)) confirm.add(k)
    } else if (
      k === 'area' && strings && !/试训|报到|集合/.test(q) && v.length >= 1 && v.length <= 2
    ) {
      const location = q.replace(/\s/g, '').replace(/^(球队所在地|所在地区|所在城市)[：:]/, '')
      const area = parseNoticeArea(location)
      if (area && area[0] === v[0] && (area[1] === v[1] || (!area[1] && (!v[1] || v[1] === v[0])))) x = area
    } else if (
      f.type === 'region' && k !== 'area' &&
      strings &&
      v.length === 2 &&
      citiesByProvince[v[0]]?.includes(v[1]) &&
      q.includes(v[1].replace(/市$/, ''))
    )
      x = v
    else if (
      f.type === 'many' &&
      strings &&
      v.every((t: string) => f.options.includes(t)) &&
      !(v.length > 1 && v.some((t: string) => t.startsWith('不限')))
    )
      x = v
    else if (
      k === 'materials' &&
      Array.isArray(v) &&
      v.length &&
      v.length <= 50 &&
      v.every(
        (m) =>
          m &&
          typeof m.name === 'string' &&
          m.name &&
          q.includes(m.name) &&
          levels.includes(m.level) &&
          stages.includes(m.stage) &&
          typeof m.note === 'string' &&
          q.includes(m.note),
      )
    )
      x = v.map(({ name, level, stage, note }) => ({ name, level, stage, note }))
    else if (typeof v === 'string' && v.trim() && v.length <= 1000) {
      if (f.type === 'one' && f.options.includes(v)) x = v
      if (['text', 'note'].includes(f.type) && v.split('\n').every((t) => q.includes(t))) x = v
      if (f.type === 'year' && /^20\d\d$/.test(v) && q.includes(v)) x = v
      if (
        ['number', 'digit', 'count'].includes(f.type) &&
        /^[1-9]\d{0,6}$/.test(v) &&
        q.match(/\d+/g)?.includes(v) &&
        +v <= (k === 'headcount' ? 255 : k === 'weightMax' ? 300 : 9999999)
      )
        x = v
      if (k === 'headcount' && v === '若干人' && q.includes('若干')) x = v
      if (k === 'deadline' && v === '长期有效' && /长期/.test(q)) x = v
      if (['date', 'deadline'].includes(f.type) && dateOK(v, q) && (k.startsWith('born') || v >= today()))
        x = v
    }
    if (
      (k === 'headcount' &&
        (!/招募|招收|引进|录取|签约/.test(q) || /参加试训|试训人数|到场|名额|参训/.test(q))) ||
      (/^(pay|salaryMin|salaryMax|unit)$/.test(k) &&
        (!/薪|工资|待遇|报酬/.test(q) || /试训费|食宿|交通/.test(q))) ||

      (k === 'events' && /经历|履历/.test(q)) ||
      (k === 'deadline' && !/截止|有效|长期/.test(q)) ||
      (/Level$/.test(k) &&
        ((v === '必须满足' && /优先|放宽/.test(q)) || (v === '优先考虑' && !/优先/.test(q))))
    )
      x = undefined
    // Only infer a choice from a verified quote. Broad roles require approval.
    if (k === 'positions' && /门将|守门员/.test(q) && /后卫/.test(q) &&
        /中场/.test(q) && /前锋/.test(q) && !/不招|除外|不含|仅限/.test(q)) {
      x = ['位置不限']
      tentative.add(k)
    }
    if (k === 'kind' && /选拔模式|集中选拔/.test(q)) {
      x = '公开试训'
      tentative.add(k)
    }
    if (k === 'title' && /^[一-龥A-Za-z0-9]{2,24}队$/.test(q)) {
      x = q + '球员招募'
      tentative.add(k)
    }
    const explicitLocal = k === 'local' && /^[一-龥]{2,15}户籍本土球员$/.test(q) && !/非|不限|排除/.test(q)
    if (explicitLocal) {
      x = ['本地户籍']
      tentative.delete(k)
    }
    if (k === 'localArea' && /户籍/.test(q)) {
      const place = q.split('户籍')[0].trim()
      const matches = Object.entries(citiesByProvince).flatMap(([province, cities]) =>
        cities.filter(city => city === place || (place.length >= 3 && place.endsWith('州') &&
          city.endsWith('自治州') && city.startsWith(place.slice(0, -1)))).map(city => [province, city]))
      if (matches.length === 1) {
        x = matches[0]
        tentative.add(k)
      }
    }
    const direct =
      (k === 'gear' && /^自备个人足球装备/.test(q) && !/无需|不必/.test(q)) ||
      (k === 'trial' && /日期另行通知/.test(q)) ||
      (['stay', 'traffic'].includes(k) && /^往返交通、住宿、餐饮\s*等[，,]均由个人自行承担/.test(q))
    if (direct) {
      x = k === 'gear' ? '球员自备' : k === 'trial' ? '另行通知' : '球员自理'
      tentative.delete(k)
    }
    if (x === undefined) {
      hold(k, q)
      continue
    }
    values[k] = x
    if (
      tentative.has(k) ||
      sensitive.includes(k) ||
      f.type === 'materials' ||
      (!direct && !explicitLocal && f.options.length && !(Array.isArray(x) ? x : [x]).every((t) => q.includes(t)))
    )
      confirm.add(k)
    warnings.push(label(k) + '依据：' + q)
  }
  // Supplement only fields with explicit local evidence. Preserve ambiguity.
  const add = (k: string, v: any, q: string) => {
    if (!v || values[k] != null || !q) return
    values[k] = v
    warnings.push(label(k) + '原文补充：' + q)
  }
  const single = (re: RegExp) => {
    const lines = raw
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter((x) => re.test(x))
    return lines.length === 1 ? lines[0] : ''
  }
  const age = single(/^年龄(?:要求|限制)?[：:].{1,120}$/)
  add('requirements', age, age)
  const experience = single(/^(?:中超|中甲|中乙|中冠)(?:联赛)?经历优先(?:[，,]并非必须)?[。]?$/)
  if (experience && !result.items.some(it=>it.key==='careerLevel' && it.value==='必须满足')) {
    add('career', [experience.slice(0, 2) + '经历'], experience)
    add('careerLevel', '优先考虑', experience)
  }
  const pos = single(/^(招募位置|场上位置)[：:].*[人名]/)
  const area = single(/^(球队所在地|所在地区)[：:]/)
  const limit = single(/^报名截止(?:日期|时间)?[：:]/)
  for (const [line, keys] of [
    [pos, ['positions', 'notes']],
    [area, ['area']],
    [limit, ['deadline']],
  ] as const) {
    if (!line) continue
    try {
      const patch = extractNotice(line, dict).values
      for (const k of keys) add(k, patch[k], line)
    } catch {
      /* leave unresolved fields for review */
    }
  }
  if (values.start && values.end && values.start > values.end) {
    delete values.start
    delete values.end
    delete values.trial
    warnings.push('试训日期顺序需核对')
  }
  if (values.start && values.deadline && values.deadline !== '长期有效' && values.deadline > values.start) {
    delete values.deadline
    warnings.push('截止日期晚于试训开始，请确认')
  }
  for (const f of fields) {
    if (values[f.key] !== undefined && !f.when(values)) {
      warnings.push(label(f.key) + '需先确认关联条件，请手动填写')
      delete values[f.key]
    }
  }
  const channels: string[] = []
  for (const [key, re, channel] of [
    ['email', /[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g, '邮箱报名'],
    ['phone', /\b1[3-9]\d{9}\b/g, '电话联系'],
    ['wechat', /微信(?:号)?[：:\s]*([a-zA-Z][\w-]{5,19})/g, '微信联系'],
    ['contact', /联系人[：:\s]*([\u4e00-\u9fa5]{2,5})/g, ''],
  ] as const) {
    const matches: string[] = []
    let m
    while ((m = re.exec(raw))) matches.push(m[1] || m[0])
    if (new Set(matches).size === 1) {
      values[key] = matches[0]
      confirm.add(key)
      if (channel) channels.push(channel)
    } else if (matches.length) warnings.push(label(key) + '有多个，请手动确认')
  }
  if (channels.length) {
    values.methods = Array.from(new Set([...(values.methods || []), ...channels]))
    confirm.add('methods')
  }
  if (!Object.keys(values).length && !warnings.length) throw Error('没有可核对的识别结果')
  for (const k of tentative) {
    if (values[k] !== undefined && confirm.has(k)) {
      suggestions[k] = values[k]
      delete values[k]
    }
  }
  return { values, warnings, confirm, suggestions }
}
