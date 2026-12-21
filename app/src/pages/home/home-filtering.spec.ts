import { describe, expect, it } from 'vitest'
import {
  createDefaultFilters,
  createInitialTabState,
  getActiveFilterCount,
  resetTabState,
  buildFilterSections,
  JOB_SALARY_UNITS,
  TEAM_REGISTRATION_TYPES,
  PLAYER_MATCH_TYPES,
  PLAYER_CAREER_STATUS_OPTIONS,
  PLAYER_AVAILABILITY_OPTIONS,
  TAB_ORDER,
} from './home-filtering'
import type { Position } from '@/types'

describe('home-filtering', () => {
  // --- createDefaultFilters ---

  describe('createDefaultFilters', () => {
    it('returns empty job regions, positions and salary unit', () => {
      const filters = createDefaultFilters('job')
      expect(filters).toEqual({ regions: [], positionIds: [], salaryUnit: '' })
    })

    it('returns team filter defaults with empty arrays', () => {
      const filters = createDefaultFilters('team')
      expect(filters).toEqual({
        regions: [],
        registrationTypes: [],
      })
    })

    it('returns player filter defaults', () => {
      const filters = createDefaultFilters('player')
      expect(filters).toEqual({
        positionIds: [],
        matchTypes: [],
        careerStatus: '',
        availabilityTypes: [],
      })
    })
  })

  // --- createInitialTabState ---

  describe('createInitialTabState', () => {
    it('returns state for all three tabs', () => {
      const state = createInitialTabState()

      expect(Object.keys(state)).toEqual(['job', 'team', 'player'])

      for (const key of TAB_ORDER) {
        expect(state[key].keyword).toBe('')
        expect(state[key].filters).toEqual(createDefaultFilters(key))
      }
    })
  })

  // --- getActiveFilterCount ---

  describe('getActiveFilterCount', () => {
    it('includes selections in both region groups alongside other conditions', () => {
      expect(getActiveFilterCount({
        hukouRegions: [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }],
        residenceRegions: [{ province: '上海市' }],
        positionIds: [1], careerStatus: '现役',
      })).toBe(5)
      expect(getActiveFilterCount({ hukouRegions: [], residenceRegions: [] })).toBe(0)
    })
    it('returns 0 for default job filters', () => {
      expect(getActiveFilterCount(createDefaultFilters('job'))).toBe(0)
    })

    it('returns 0 for default team filters', () => {
      expect(getActiveFilterCount(createDefaultFilters('team'))).toBe(0)
    })

    it('returns 0 for default player filters', () => {
      expect(getActiveFilterCount(createDefaultFilters('player'))).toBe(0)
    })

    it('counts non-empty string values', () => {
      const count = getActiveFilterCount({
        positionIds: [],
        salaryUnit: 'month',
      })
      expect(count).toBe(1)
    })

    it('counts array items individually', () => {
      const count = getActiveFilterCount({
        registrationTypes: ['俱乐部主体', '民间组织'],
        regions: [{ province: '北京市' }, { province: '浙江省', city: '杭州市' }],
      })
      expect(count).toBe(4)
    })

    it('handles mixed populated values', () => {
      const count = getActiveFilterCount({
        positionIds: [1, 2, 3],
        matchTypes: ['11人制'],
        careerStatus: '现役',
        availabilityTypes: [],
      })
      expect(count).toBe(5) // 3 positions + 1 match type + 1 career status
    })
  })

  // --- resetTabState ---

  describe('resetTabState', () => {
    it('clears region back to 全国 and resets filters for player tab', () => {
      const state = {
        keyword: '前锋',
        filters: { positionIds: [1, 2], matchTypes: ['11人制'], careerStatus: '现役', availabilityTypes: ['周末'], hukouRegions: [{ province: '上海市' }], residenceRegions: [{ province: '浙江省' }] },
      }

      const next = resetTabState(state, 'player')

      expect(next.filters).toEqual(createDefaultFilters('player'))
      expect(getActiveFilterCount(next.filters)).toBe(0)
    })

    it('clears region and resets filters for team tab', () => {
      const state = {
        keyword: '',
        filters: { regions: [{ province: '北京市' }], registrationTypes: ['俱乐部主体'] },
      }

      const next = resetTabState(state, 'team')

      expect(next.filters).toEqual(createDefaultFilters('team'))
    })

    it('preserves the search keyword', () => {
      const state = {
        keyword: '搜索词',
        filters: createDefaultFilters('job'),
      }

      expect(resetTabState(state, 'job').keyword).toBe('搜索词')
    })
  })

  // --- buildFilterSections ---

  describe('buildFilterSections', () => {
    it('returns 8 sections for job tab with position options', () => {
      const positions: Position[] = [
        { id: 1, name: '前锋', abbreviation: 'FW', enabled: true, sortOrder: 1 },
        { id: 2, name: '中场', abbreviation: 'MF', enabled: true, sortOrder: 2 },
      ]

      const sections = buildFilterSections({ type: 'job', positions })

      expect(sections).toHaveLength(8)
      expect(sections[0]).toEqual({
        key: 'positionIds',
        label: '招募位置',
        mode: 'multiple',
        options: [
          { label: '前锋', value: 1 },
          { label: '中场', value: 2 },
        ],
      })
      expect(sections[1]).toEqual({
        key: 'salaryUnit',
        label: '薪资单位',
        mode: 'single',
        options: JOB_SALARY_UNITS,
      })
    })

    it('buildFilterSections returns position + salary sections for job tab', () => {
      const sections = buildFilterSections({ type: 'job', positions: [{ id: 1, name: '中场' } as any] })
      expect(sections.map((s) => s.key)).toEqual(['positionIds','salaryUnit','salaryMin','kind','event','squad','open','free'])
    })

    it('returns empty position options for job tab when none provided', () => {
      const sections = buildFilterSections({ type: 'job' })

      expect(sections[0].key).toBe('positionIds')
      expect(sections[0].options).toEqual([])
    })

    it('combines team and agent registration subjects in one filter section', () => {
      const sections = buildFilterSections({ type: 'team' })

      expect(sections).toHaveLength(1)
      expect(sections[0].key).toBe('registrationTypes')
      expect(sections[0].label).toBe('注册主体')
      expect(sections[0].mode).toBe('multiple')
      expect(sections[0].options).toEqual([
        ...TEAM_REGISTRATION_TYPES,
        { label: '个人经纪', value: 'individual' },
        { label: '经纪公司', value: 'company' },
      ])
      expect(sections.some((s) => s.key === 'hasBusinessEntity')).toBe(false)
      expect(sections[0].options.some((o) => o.value === '工商主体')).toBe(true)
    })

    it('returns 4 sections for player tab with position options', () => {
      const positions: Position[] = [
        { id: 1, name: '前锋', abbreviation: 'FW', enabled: true, sortOrder: 1 },
        { id: 2, name: '中场', abbreviation: 'MF', enabled: true, sortOrder: 2 },
      ]

      const sections = buildFilterSections({ type: 'player', positions })

      expect(sections).toHaveLength(4)

      expect(sections[0].key).toBe('positionIds')
      expect(sections[0].mode).toBe('multiple')
      expect(sections[0].options).toEqual([
        { label: '前锋', value: 1 },
        { label: '中场', value: 2 },
      ])

      expect(sections[1].key).toBe('matchTypes')
      expect(sections[1].options).toEqual(PLAYER_MATCH_TYPES)

      expect(sections[2].key).toBe('careerStatus')
      expect(sections[2].mode).toBe('single')
      expect(sections[2].options).toEqual(PLAYER_CAREER_STATUS_OPTIONS)

      expect(sections[3].key).toBe('availabilityTypes')
      expect(sections[3].mode).toBe('multiple')
      expect(sections[3].options).toEqual(PLAYER_AVAILABILITY_OPTIONS)
    })

    it('returns empty position options when none provided', () => {
      const sections = buildFilterSections({ type: 'player' })

      expect(sections[0].key).toBe('positionIds')
      expect(sections[0].options).toEqual([])
    })
  })

  // --- Constants ---

  describe('constants', () => {
    it('TAB_ORDER contains all three tabs', () => {
      expect(TAB_ORDER).toEqual(['player', 'team', 'job'])
    })

    it('has player as the first tab', () => {
      expect(TAB_ORDER[0]).toBe('player')
    })

    it('JOB_SALARY_UNITS has expected first option (全部)', () => {
      expect(JOB_SALARY_UNITS[0]).toEqual({ label: '全部', value: '' })
    })

    it('all filter option arrays are non-empty', () => {
      expect(JOB_SALARY_UNITS.length).toBeGreaterThan(0)
      expect(TEAM_REGISTRATION_TYPES.length).toBeGreaterThan(0)
      expect(PLAYER_MATCH_TYPES.length).toBeGreaterThan(0)
      expect(PLAYER_CAREER_STATUS_OPTIONS.length).toBeGreaterThan(0)
      expect(PLAYER_AVAILABILITY_OPTIONS.length).toBeGreaterThan(0)
    })

    it('TEAM_REGISTRATION_TYPES includes the merged 工商主体 option', () => {
      expect(TEAM_REGISTRATION_TYPES).toContainEqual({ label: '工商主体', value: '工商主体' })
    })
  })
})
