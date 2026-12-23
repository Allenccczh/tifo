import { fields } from '@/utils/recruitment'
import { AGENT_SUBJECT_LABELS } from '@/types/agent'
import type { Position } from '@/types'
import type { PlayerRegionFilter } from '@/types/player'
import {
  CAREER_STATUS_VALUES,
  AVAILABILITY_TYPE_VALUES,
  REGISTRATION_SUBJECT_VALUES,
  toLabelValue,
} from '@/utils/labels'

export type HomeTab = 'job' | 'team' | 'player'
export const TAB_LABELS: Record<HomeTab, string> = { job: '招募', team: '球队/经纪', player: '球员' }

type LocationFilterValue = { regions?: PlayerRegionFilter[] }

export type JobFilterValue = LocationFilterValue & {
  positionIds?: number[]
  salaryMin?: number
  kind?:string; event?:string; squad?:string; open?:string; free?:string
  salaryUnit?: string
}

export type TeamFilterValue = LocationFilterValue & {
  registrationTypes?: string[]
}

export type PlayerFilterValue = {
  hukouRegions?: PlayerRegionFilter[]
  residenceRegions?: PlayerRegionFilter[]
  positionIds?: number[]
  matchTypes?: string[]
  careerStatus?: string
  availabilityTypes?: string[]
}

export type HomeFilterValue = JobFilterValue | TeamFilterValue | PlayerFilterValue

export type HomeTabState = {
  keyword: string
  filters: HomeFilterValue
}

export type FilterOption = {
  label: string
  value: string | number
}

export type FilterSection = {
  key: string
  label: string
  mode: 'single' | 'multiple'
  options: FilterOption[]
}

export const JOB_SALARY_UNITS: FilterOption[] = [
  { label: '全部', value: '' },
  { label: '按月', value: 'month' },
  { label: '按场', value: 'match' },
  { label: '按季度', value: 'season' },
]

// Merged registration-subject options (注册主体), now including 工商主体.
export const TEAM_REGISTRATION_TYPES: FilterOption[] = toLabelValue(REGISTRATION_SUBJECT_VALUES)

export const PLAYER_MATCH_TYPES: FilterOption[] = [
  { label: '11人制', value: '11人制' },
  { label: '6-10人制', value: '6-10人制' },
  { label: '5人制', value: '5人制' },
  { label: '5人以下', value: '5人以下' },
]

export const PLAYER_CAREER_STATUS_OPTIONS: FilterOption[] = [
  { label: '全部', value: '' },
  ...toLabelValue(CAREER_STATUS_VALUES),
]

export const PLAYER_AVAILABILITY_OPTIONS: FilterOption[] = toLabelValue(AVAILABILITY_TYPE_VALUES)

export const TAB_ORDER: HomeTab[] = ['player', 'team', 'job']

export function createDefaultFilters(tab: HomeTab): HomeFilterValue {
  if (tab === 'job') {
    return { regions: [], positionIds: [], salaryUnit: '' }
  }

  if (tab === 'team') {
    return { regions: [], registrationTypes: [] }
  }

  return { positionIds: [], matchTypes: [], careerStatus: '', availabilityTypes: [] }
}

export function createInitialTabState(): Record<HomeTab, HomeTabState> {
  return {
    job: { keyword: '', filters: createDefaultFilters('job') },
    team: { keyword: '', filters: createDefaultFilters('team') },
    player: { keyword: '', filters: createDefaultFilters('player') },
  }
}

export function resetTabState(state: HomeTabState, tab: HomeTab): HomeTabState {
  return { ...state, filters: createDefaultFilters(tab) }
}

export function getActiveFilterCount(filters: HomeFilterValue) {
  return Object.values(filters).reduce((count, value) => {
    if (Array.isArray(value)) return count + value.length
    if (value === '' || value == null) return count
    return count + 1
  }, 0)
}

function buildPositionOptions(positions: Position[]) {
  return positions.map((position) => ({
    label: position.name,
    value: position.id,
  }))
}

export function buildFilterSections(params: {
  type: HomeTab
  positions?: Position[]
}): FilterSection[] {
  const { type, positions = [] } = params

  if (type === 'job') {
    return [
      { key: 'positionIds', label: '招募位置', mode: 'multiple', options: buildPositionOptions(positions) },
      { key: 'salaryUnit', label: '薪资单位', mode: 'single', options: JOB_SALARY_UNITS },
      { key:'salaryMin',label:'最低薪资（元）',mode:'single',options:[{label:'全部',value:''},...[100,300,500,1000,3000,5000,10000].map(value=>({label:value+' 元以上',value}))] },
      ...[['kind','招募方式','kind'],['event','目标赛事','events'],['squad','招募梯队','squads'],['open','正在招募',''],['free','免费试训（仅试训费）','']].map(([key,label,source])=>({
        key,label,mode:'single' as const,options:[{label:'全部',value:''},...[...(fields.find(f=>f.key===source)?.options||['是','否']),...(key==='event'?['苏超','东北超','浙超']:key==='squad'?['梯队']:[])].map(value=>({label:value,value}))]
      })),
    ]
  }

  if (type === 'team') {
    return [
      { key: 'registrationTypes', label: '注册主体', mode: 'multiple', options: [
        ...TEAM_REGISTRATION_TYPES,
        ...Object.entries(AGENT_SUBJECT_LABELS).map(([value, label]) => ({ value, label })),
      ] },
    ]
  }

  return [
    { key: 'positionIds', label: '场上位置', mode: 'multiple', options: buildPositionOptions(positions) },
    { key: 'matchTypes', label: '比赛类型', mode: 'multiple', options: PLAYER_MATCH_TYPES },
    { key: 'careerStatus', label: '职业状态', mode: 'single', options: PLAYER_CAREER_STATUS_OPTIONS },
    { key: 'availabilityTypes', label: '可参与类型', mode: 'multiple', options: PLAYER_AVAILABILITY_OPTIONS },
  ]
}
