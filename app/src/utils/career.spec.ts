import { describe, expect, it } from 'vitest'
import { formatCareerPeriod, normalizeCareersForSave, sortCareersByRecency } from './career'

describe('normalizeCareersForSave', () => {
  it('returns a readable message for invalid career dates', () => {
    const result = normalizeCareersForSave([
      { category: 'campus', teamName: '茶杀杀 8601', startDate: '2343-22' },
    ])

    expect(result.message).toBe('第 1 条（校园履历）的开始时间格式不正确，请按 YYYY-MM 填写，例如 2024-03')
  })

  it('normalizes month input to ISO dates for the API', () => {
    const result = normalizeCareersForSave([
      { category: 'professional', teamName: ' 深圳雷霆 ', startDate: '2024-3', endDate: '', honors: ' 冠军 ' },
    ])

    expect(result.careers?.[0]).toMatchObject({
      category: 'professional',
      teamName: '深圳雷霆',
      startDate: '2024-03-01',
      honors: '冠军',
    })
    expect(result.careers?.[0].endDate).toBeUndefined()
  })
})

describe('career timeline', () => {
  it('shows ongoing careers first, then recent end dates, and leaves undated careers last', () => {
    const careers = [
      { category: 'campus', teamName: '校园', startDate: '2018-09-01', endDate: '2022-06-30' },
      { category: 'amateur', teamName: '未知' },
      { category: 'professional', teamName: '较早至今', startDate: '2023-01-01' },
      { category: 'professional', teamName: '最近结束', startDate: '2022-01-01', endDate: '2025-03-01' },
      { category: 'professional', teamName: '最近至今', startDate: '2024-01-01' },
      { category: 'amateur', teamName: '只有结束', endDate: '2024-05-01' },
    ]

    expect(sortCareersByRecency(careers).map(({ teamName }) => teamName)).toEqual([
      '最近至今', '较早至今', '最近结束', '只有结束', '校园', '未知',
    ])
    expect(careers[0].teamName).toBe('校园')
  })

  it('uses start date for equal end dates and keeps equal dates in their original order', () => {
    const careers = [
      { category: 'professional', teamName: '较早开始', startDate: '2020-01-01', endDate: '2024-01-01' },
      { category: 'professional', teamName: '较晚开始', startDate: '2021-01-01', endDate: '2024-01-01' },
      { category: 'professional', teamName: '同日期', startDate: '2021-01-01', endDate: '2024-01-01' },
    ]

    expect(sortCareersByRecency(careers).map(({ teamName }) => teamName)).toEqual(['较晚开始', '同日期', '较早开始'])
  })

  it('formats only known dates without inventing a start time', () => {
    expect(formatCareerPeriod({ category: 'professional', teamName: 'D', startDate: '2021-06-01', endDate: '2023-08-01' })).toBe('2021-06～2023-08')
    expect(formatCareerPeriod({ category: 'professional', teamName: 'A', startDate: '2024-03-01' })).toBe('2024-03～至今')
    expect(formatCareerPeriod({ category: 'professional', teamName: 'B', endDate: '2023-08-01' })).toBe('2023-08')
    expect(formatCareerPeriod({ category: 'professional', teamName: 'C' })).toBe('时间未填写')
  })
})
