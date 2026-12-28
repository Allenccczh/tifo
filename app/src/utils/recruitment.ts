import { formatRegion, regionCity, NATIONWIDE } from './region'
import { fields, standard, state, validate, type Values } from '../../../shared/recruitment'
export {
  sections,
  fields,
  materials,
  levels,
  stages,
  state,
  today,
  validate,
} from '../../../shared/recruitment'
export type { Values, Field } from '../../../shared/recruitment'
const units: Record<string, string> = { month: '月', match: '场', season: '季度' }
export function kindLabel(kind?: string) {
  if (kind === '球员选拔') return '公开试训'
  if (kind === '长期招募' || kind === '定向招募') return '球员招募'
  return kind
}
export function wireKind(kind?: string) {
  return kind === '球员招募' ? '定向招募' : kind
}
export function jobRegion(j: Values) {
  return [formatRegion(j, true), j.recruitment?.district].filter(Boolean).join(' · ')
}
export function fromJob(j: Values): Values {
  const r = j.recruitment || {}
  return {
    ...r,
    kind: kindLabel(r.kind),
    originalKind: r.kind,
    title: j.title,
    positions: r.anyPosition ? ['位置不限'] : j.positions || [],
    headcount: r.several ? '若干人' : String(j.headcount || ''),
    area: r.district
      ? [j.locationProvince, j.locationCity || '', r.district]
      : [j.locationProvince, regionCity(j)].filter(Boolean),
    deadline: r.longTerm || (!j.deadline && r.kind === '长期招募') ? '长期有效' : j.deadline?.slice(0, 10),
    salaryMin: j.salaryMin == null ? '' : String(j.salaryMin),
    salaryMax: j.salaryMax == null ? '' : String(j.salaryMax),
    unit: units[j.salaryUnit],
    pay: r.pay || (j.salaryMin != null || j.salaryMax != null ? '金额范围' : ''),
    description: j.description,
    requirements: j.requirements,
    methods: r.methods || ['平台内联系'],
  }
}
export function toJob(v: Values) {
  const r: Values = {}
  for (const key of ['height','weightMin']) if (v[key] != null) r[key] = v[key]
  for (const f of fields) {
    const x = v[f.key]
    if (!standard.includes(f.key) && f.when(v) && x?.length) r[f.key] = typeof x === 'string' ? x.trim() : x
  }
  if (r.kind) r.kind = v.originalKind && kindLabel(v.originalKind) === r.kind &&
    (v.originalKind !== '长期招募' || v.deadline === '长期有效') ? v.originalKind : wireKind(r.kind)
  if (r.visibility === '仅公开城市' && r.venue) r.venue = r.venue.slice(0, 2)
  if (v.area?.[2]) r.district = v.area[2]
  if (v.positions?.includes('位置不限')) r.anyPosition = true
  if (v.headcount === '若干人') r.several = true
  if (v.deadline === '长期有效') r.longTerm = true
  const money = v.pay === '金额范围'
  return {
    title: v.title?.trim() || '',
    positions: r.anyPosition ? [] : v.positions || [],
    headcount: r.several ? 0 : Number(v.headcount),
    locationProvince: v.area?.[0],
    locationCity: v.area?.[2] ? v.area[1] : regionCity({ locationProvince: v.area?.[0], locationCity: v.area?.[1] }) || '',
    deadline: r.longTerm ? null : v.deadline || null,
    salaryMin: money && v.salaryMin ? Number(v.salaryMin) : null,
    salaryMax: money && v.salaryMax ? Number(v.salaryMax) : null,
    salaryUnit: money ? Object.keys(units).find((k) => units[k] === v.unit) || null : null,
    description: v.description?.trim() || null,
    requirements: v.requirements?.trim() || null,
    recruitment: r,
  }
}
export function formIssues(v:Values) {
  const errors:Record<string,string>={}
  const job=toJob(v)
  validate(job,errors)
  if(v.start && job.deadline && job.deadline>v.start) errors.deadline='报名截止日期不能晚于试训开始日期'
  return errors
}
export function checkForm(v: Values) {
  const job = toJob(v)
  if (v.start && job.deadline && job.deadline > v.start) return '报名截止日期不能晚于试训开始日期'
  return validate(job)
}
export function salary(j: Values) {
  const { salaryMin: a, salaryMax: b, salaryUnit: u } = j
  if (a == null && b == null) return j.recruitment?.pay === '金额范围' ? '' : j.recruitment?.pay || ''
  return (
    (a != null && b != null ? a + '–' + b + '元' : a != null ? a + '元起' : b + '元以内') +
    (units[u] ? '/' + units[u] : '')
  )
}
export function labels(r: Values = {}, key: string) {
  return [...(r[key] || []).filter((s: string) => s !== '其他'), r[key + 'Extra']].filter(Boolean)
}
export function positionText(j: Values, dict: { id: number; name: string }[]) {
  return j.recruitment?.anyPosition
    ? '位置不限'
    : j.positions?.length
      ? j.positions.map((id: number) => dict.find((p) => p.id === id)?.name || '位置 ' + id).join('、')
      : '位置未注明'
}
export function countText(j: Values) {
  return j.recruitment?.several ? '若干人' : j.headcount ? j.headcount + '人' : '人数未注明'
}
export function trialText(r: Values = {}) {
  return r.start ? [r.start, r.end].filter(Boolean).join(' 至 ') : r.trial === '另行通知' ? r.trial : ''
}
export function matchJob(j: Values, p: Values) {
  const r = j.recruitment || {}
  if ((p.teamId && Number(p.teamId) !== j.teamId) || (p.keyword && !JSON.stringify(j).includes(p.keyword)))
    return false
  if (
    (p.salaryUnit && p.salaryUnit !== j.salaryUnit) ||
    (p.salaryMin && !(j.salaryMin >= Number(p.salaryMin)))
  )
    return false
  if (
    p.positionIds?.length &&
    !r.anyPosition &&
    !String(p.positionIds)
      .split(',')
      .every((x) => j.positions.includes(Number(x)))
  )
    return false
  if (
    p.regions?.length &&
    j.locationProvince !== NATIONWIDE &&
    !p.regions.some(
      (x: Values) =>
        (!x.province || x.province === j.locationProvince) && (!x.city || !regionCity(j) || x.city === j.locationCity),
    )
  )
    return false
  if (
    (p.kind && kindLabel(r.kind) !== kindLabel(p.kind)) ||
    (p.event && !labels(r, 'events').includes(p.event) && !r.events?.includes(p.event)) ||
    (p.squad && !labels(r, 'squads').includes(p.squad) && !r.squads?.includes(p.squad))
  )
    return false
  if (p.open && (p.open === '是') === (state(j) === '已截止')) return false
  if (p.free && r.fee !== (p.free === '是' ? '免费试训' : '收取试训费用')) return false
  return true
}
