import { describe, it, expect, vi } from 'vitest'
import { createInitialTabState } from '../home-filtering'

const mocks = vi.hoisted(() => ({ useListHook: vi.fn((build) => build) }))
vi.mock('./useListHook', () => mocks)
import { useJobList } from './useJobList'
import { useTeamAgentList } from './useTeamAgentList'

describe('location region queries', () => {
  function lastBuilder() {
    const { calls } = mocks.useListHook.mock
    return calls[calls.length - 1][0]
  }

  const regions = [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }]

  it.each([['job', useJobList], ['team', useTeamAgentList]] as const)('passes %s regions as an array', (tab, useList) => {
    useList()
    const build = lastBuilder()
    const state = createInitialTabState()[tab]
    expect(build(state)).toMatchObject({ regions: [] })
    expect(build({ ...state, filters: { ...state.filters, regions } })).toMatchObject({ regions })
  })

  it('combines job filters with selected regions', () => {
    useJobList()
    const build = lastBuilder()
    const filters = { regions, positionIds: [1], salaryUnit: 'month', salaryMin: 5000 }
    expect(build({ keyword: '前锋', filters })).toMatchObject({ keyword: '前锋', ...filters })
  })
})
