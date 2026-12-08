import { describe, it, expect, vi } from 'vitest'
import { createInitialTabState } from '../home-filtering'

const mocks = vi.hoisted(() => ({ useListHook: vi.fn((build) => build) }))
vi.mock('./useListHook', () => mocks)
import { buildJobFilters, useJobList } from './useJobList'
import { useTeamAgentList } from './useTeamAgentList'

describe('location region queries', () => {
  const regions = [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }]

  it.each([['job', useJobList], ['team', useTeamAgentList]] as const)('passes %s regions as an array', (tab, useList) => {
    useList()
    const calls = mocks.useListHook.mock.calls
    const build = calls[calls.length - 1][0]
    const state = createInitialTabState()[tab]
    expect(build(state)).toMatchObject({ regions: [] })
    expect(build({ ...state, filters: { ...state.filters, regions } })).toMatchObject({ regions })
  })

  it('keeps list regions out of the subscription draft', () => {
    const filters = buildJobFilters({ keyword: '前锋', filters: { regions, positionIds: [1], salaryUnit: 'month' } })
    expect(filters).toMatchObject({ keyword: '前锋', positionIds: [1], salaryUnit: 'month' })
    expect(filters).not.toHaveProperty('regions')
    expect(filters).not.toHaveProperty('province')
    expect(filters).not.toHaveProperty('city')
  })
})
