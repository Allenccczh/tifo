import { describe, it, expect, vi } from 'vitest'
vi.mock('@nutui/nutui-react-taro', () => ({ Checkbox: () => null }))
import { togglePlayerRegion } from './player-region-filter'
import { filterCitiesByProvince } from '@/data/filter-regions'

describe('player region selections', () => {
  it('supports cities in the same and different provinces and toggles without duplicates', () => {
    const guangzhou = { province: '广东省', city: '广州市' }
    const shenzhen = { province: '广东省', city: '深圳市' }
    const hangzhou = { province: '浙江省', city: '杭州市' }
    const selected = togglePlayerRegion(togglePlayerRegion([guangzhou], shenzhen), hangzhou)
    expect(selected).toEqual([guangzhou, shenzhen, hangzhou])
    expect(togglePlayerRegion(selected, shenzhen)).toEqual([guangzhou, hangzhou])
  })

  it('replaces the province cities with one whole-province selection and can remove it', () => {
    const hangzhou = { province: '浙江省', city: '杭州市' }
    const selected = togglePlayerRegion([{ province: '广东省', city: '广州市' }, { province: '广东省', city: '深圳市' }, hangzhou], { province: '广东省' })
    expect(selected).toEqual([hangzhou, { province: '广东省' }])
    expect(togglePlayerRegion(selected, { province: '广东省' })).toEqual([hangzhou])
  })

  it('includes cities absent from the old shortlist and preserves HK/MO/TW options', () => {
    expect(filterCitiesByProvince['广东省']).toContain('清远市')
    expect(filterCitiesByProvince['云南省']).toContain('怒江傈僳族自治州')
    expect(filterCitiesByProvince['浙江省']).toContain('丽水市')
    expect(filterCitiesByProvince['香港特别行政区']).toContain('中西区')
    expect(filterCitiesByProvince['台湾省']).toContain('台北市')
  })
})
