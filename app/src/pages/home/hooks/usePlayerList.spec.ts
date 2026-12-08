import { describe, it, expect, vi } from 'vitest'
import { createInitialTabState } from '../home-filtering'
const mocks = vi.hoisted(() => ({ useListHook: vi.fn((build) => build) }))
vi.mock('./useListHook', () => mocks)
import { usePlayerList } from './usePlayerList'

describe('player region query', () => {
  it('serializes both independent region groups and defaults each to nationwide', () => {
    usePlayerList()
    const build = mocks.useListHook.mock.calls[0][0]
    const state = createInitialTabState().player
    expect(build(state)).toMatchObject({ hukouRegions: '[]', residenceRegions: '[]' })
    const hukouRegions = [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }]
    const residenceRegions = [{ province: '上海市' }]
    const params = build({ ...state, filters: { hukouRegions, residenceRegions } })
    expect(params).toMatchObject({ hukouRegions: JSON.stringify(hukouRegions), residenceRegions: JSON.stringify(residenceRegions) })
    expect(params).not.toHaveProperty('province')
    expect(params).not.toHaveProperty('regions')
  })
})
