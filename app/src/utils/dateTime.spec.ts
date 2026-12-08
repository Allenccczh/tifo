import { describe, expect, it } from 'vitest'
import { getActivityLabel } from './dateTime'

describe('getActivityLabel', () => {
  const now = Date.parse('2026-11-17T16:01:00Z') // Beijing Nov 18, 00:01

  it.each([
    ['2026-11-17T16:00:00Z', '今日活跃'],
    ['2026-11-17T16:01:00Z', '今日活跃'],
    ['2026-11-17T15:59:59Z', '最近活跃'],
    ['2026-11-14T16:01:00Z', '最近活跃'],
    ['2026-11-14T16:00:59Z', ''],
    ['2026-11-17T16:01:01Z', ''],
    [null, ''],
    [undefined, ''],
    ['invalid', ''],
  ])('formats %s as %s independently of device timezone', (timestamp, expected) => {
    expect(getActivityLabel(timestamp, now)).toBe(expected)
  })
})
