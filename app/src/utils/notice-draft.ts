import { provinces } from '@/data/regions'
import { filterCitiesByProvince } from '@/data/filter-regions'
import { isMunicipality, NATIONWIDE } from './region'
import { today, fields, type Values } from './recruitment'

export const essential = ['title', 'kind', 'positions', 'headcount', 'area']
export const missing = (v: Values) => essential.filter((k) => !v[k]?.length)
export const label = (key: string) => fields.find((f) => f.key === key)?.label || key
const unique = <T>(arr: T[]) => Array.from(new Set(arr))

function calendar(s: string, year = '') {
  const m = s.match(/^(?:(20\d\d)[年./-])?(\d{1,2})[月./-](\d{1,2})日?$/)
  if (!m) return ''
  const d = [m[1] || year, m[2].padStart(2, '0'), m[3].padStart(2, '0')].join('-')
  return d.length === 10 && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d
    ? d
    : ''
}

export function extractNotice(raw: string, dict: { id: number; name: string }[], now = today()) {
  if (!raw.trim() || raw.length > 20000) throw Error('请提供 1–20000 字的招募公告')
  let text = raw.trim()
  if (text.startsWith('{')) {
    const draft = JSON.parse(text)
    text = Object.keys(draft)
      .filter((k) => typeof draft[k] === 'string' && draft[k].trim())
      .map((k) => k + ':' + draft[k])
      .join('\n')
  }
  const s = text.replace(/[ \t\r]/g, '').replace(/：/g, ':')
  const v: Values = {}
  const warnings: string[] = []
  const multiple = () => {
    throw Error('公告可能含多支球队或多组时间，请在原文中只保留一支球队、一个场次后重试')
  }
  const get = (key: string) => {
    const re = new RegExp('(?:^|[\\n，,；;。])(?:' + key + ')[:为]?([^\\n；;。]+)', 'g')
    const all: string[] = []
    let m
    while ((m = re.exec(s))) all.push(m[1])
    if (unique(all).length > 1) multiple()
    return all[0] || ''
  }
  if (
    (s.match(/(?:试训时间|试训日期|选拔时间|球队名称|俱乐部名称)[:为]/g) || []).filter(
      (x) => x.includes('时间') || x.includes('日期'),
    ).length > 1 ||
    /(?:第一|第1|A)(?:组|队|场|批)[\s\S]*?(?:第二|第2|B)(?:组|队|场|批)/.test(s) ||
    (s.match(/[^\n，、。]{2,24}(?:足球俱乐部|足球队)(?:招募|公开|公告|\n|$)/g) || []).length > 1
  )
    multiple()
  const team = get('球队名称|俱乐部名称|招募球队|球队:|队名:')
  if (
    /[、和与,，]/.test(team) ||
    (s.match(/(?:队|俱乐部)[:：]/g) || []).length > 1 ||
    (s.match(/(?:公告|简章|招募令)\s*$/gm) || []).length > 1
  )
    multiple()
  const title =
    get('招募标题|标题') ||
    text
      .split('\n')[0]
      .trim()
      .match(/^[^:：。]{2,55}(?:公告|通知|简章|招募令|公开试训|球员招募)$/)?.[0]
  if (title && title.length <= 60) v.title = title
  if (/(?:公开试训|集中试训)/.test(s) && /(?:无需试训|不设试训|取消试训|不组织|不安排)/.test(s))
    warnings.push('招募方式有冲突，请核对')
  else if (
    /公开试训|集中试训|集中选拔|试训时间|试训日期|选拔时间/.test(s) &&
    !/不组织|不设试训|无需试训/.test(s)
  )
    v.kind = '公开试训'
  else if (/球员招募|定向招募|招募球员|招募方式:球员招募/.test(s) && !/试训/.test(s)) v.kind = '球员招募'
  const area = get('所在地区|球队所在地|所在城市')
  if (area) {
    const matches: string[][] = area === NATIONWIDE ? [[NATIONWIDE]] : []
    for (const p of provinces) {
      if (area === p || area === p + (isMunicipality(p) ? '全市' : '全省')) matches.push([p])
      if (isMunicipality(p)) continue
      for (const c of filterCitiesByProvince[p] || []) {
        if ([p + c, c, p + c + '全市', c + '全市', p.replace(/省$/, '') + c].includes(area)) matches.push([p, c])
      }
    }
    if (matches.length === 1) v.area = matches[0]
    else warnings.push('所在地区需手动选择')
  }
  const season = s.match(/(20\d{2})赛季/)?.[1]
  if (season && +season >= +now.slice(0, 4) - 2 && +season <= +now.slice(0, 4) + 9) v.season = season
  const eventLine = get('目标赛事|参加赛事|参赛赛事') || title || ''
  const events = fields
    .find((f) => f.key === 'events')!
    .options.filter((x) => x !== '其他' && eventLine.includes(x))
  if (events.length) v.events = events
  const pos =
    get('招募位置|场上位置|招募岗位|需求位置|位置') ||
    s.match(/(?:中锋|中后卫|后腰|门将|边锋)\d+[人名][^。\n]*/)?.[0] ||
    ''
  const total = get('招募人数|计划招募|共招募|合计').split(/[，,]/)[0]
  const norm = (n: string) => n.replace(/^守门员$/, '门将').replace(/^中卫$/, '中后卫')
  const ids: number[] = []
  const counts: number[] = []
  let unclear = false
  if (/^(各位置|位置不限)(若干[人名]?)?$/.test(pos)) v.positions = ['位置不限']
  else if (pos) {
    for (const part of pos.split(/[、,，/和]+/)) {
      const m = part.match(/^([\u4e00-\u9fa5]+?)[:×x]?(\d+|若干)?[名人]?$/)
      const found = m && dict.find((p) => norm(p.name) === norm(m[1]))
      if (!found || ids.includes(found.id)) {
        unclear = true
        continue
      }
      ids.push(found.id)
      if (m?.[2] && +m[2] > 0) counts.push(+m[2])
    }
    if (!unclear && ids.length) v.positions = ids
    if (/[\d若]/.test(pos) && pos.length < 950) v.notes = '招募位置：' + pos
  }
  const sum = counts.reduce((a, b) => a + b, 0)
  const complete = counts.length && counts.length === ids.length && !unclear
  const n =
    total.replace(/[人名]$/, '') ||
    (complete ? String(sum) : /若干/.test(pos) && !counts.length ? '若干' : '')
  if (
    unclear ||
    (complete && +n !== sum) ||
    (n && !/^(若干|[1-9]\d{0,2})$/.test(n)) ||
    +n > 255 ||
    (+n && +n < sum)
  )
    warnings.push('位置或人数不明确，请核对各位置人数和总数')
  else if (n) v.headcount = n === '若干' ? '若干人' : n
  const age = get('年龄要求|年龄限制|年龄')
  const experience = get('经历要求|履历要求') || s.match(/[^。\n；]{0,60}(?:经历|经验)[^。\n；]{0,35}/)?.[0]
  const req = [age, experience].filter(Boolean).join('；')
  if (req && req.length <= 1000) v.requirements = req
  const trial = get('试训时间|试训日期|选拔时间')
  if (trial) {
    const parts = trial.replace('日-', '日至').split(/[至到~—–]/)
    if (parts.length > 2 || /[、,，或]/.test(trial)) multiple()
    const start = calendar(parts[0])
    const end = parts.length === 2 ? calendar(parts[1], start.slice(0, 4)) : ''
    if (trial === '另行通知') v.trial = trial
    else if (!start || start < now || (parts.length === 2 && (!end || end < start)))
      warnings.push('试训时间过期、模糊或顺序有误')
    else {
      v.trial = end ? '指定日期范围' : '指定单日'
      v.start = start
      if (end) v.end = end
    }
  }
  if (get('试训地点|试训地址|选拔地点')) warnings.push('试训地点请对照原文选择公开范围，未自动公开地址')
  const limit = get('报名截止日期|报名截止时间|报名截止|截止报名') || get('招募有效期')
  const long = /长期招募|长期有效/.test(s)
  const date = calendar(limit)
  if (long && (!limit || /^长期(招募|有效)$/.test(limit))) v.deadline = '长期有效'
  else if (date && !long && date >= now && (!v.start || date <= v.start)) v.deadline = date
  else if (limit) warnings.push('有效期过期、含糊或与试训时间冲突')
  const pay = get('薪资待遇|薪酬待遇|薪资')
  if (['面议', '暂不公开', '无固定薪资'].includes(pay)) v.pay = pay
  else if (pay) warnings.push('薪资请按原文核对金额及单位')
  if (pay) {
    const money = pay.match(/^(\d{1,7})[-至~](\d{1,7})元\/(月|场|季度)$/)
    if (money && +money[1] > 0 && +money[1] <= +money[2]) {
      Object.assign(v, { pay: '金额范围', salaryMin: money[1], salaryMax: money[2], unit: money[3] })
      warnings.pop()
    }
  }
  const costs = (k: string, re: RegExp) => {
    const lines = s.split(/[，,。；;\n]/).filter((x) => re.test(x))
    if (!lines.length) return
    const line = lines[0]
    if (lines.length > 1 || /部分|补贴|报销|不承担/.test(line)) warnings.push(label(k) + '待核对')
    else if (/自理|自费|球员承担/.test(line)) v[k] = '球员自理'
    else if (/(?:俱乐部|球队)承担|包吃住/.test(line)) v[k] = '球队承担'
    else warnings.push(label(k) + '待核对')
  }
  costs('stay', /食宿|包吃住/)
  costs('traffic', /交通费|路费/)
  if (/试训费用?:?免费|免费试训/.test(s) && !/收费|不免费|非免费|收取/.test(s)) v.fee = '免费试训'
  if (!Object.keys(v).length) throw Error('未提取到可靠字段，请检查公告或手动填写')
  return { values: v, warnings }
}
