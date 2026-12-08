import { describe, it, expect } from 'vitest'
import { deriveMatchStatus, type MatchStatus } from './match-status'

describe('deriveMatchStatus', () => {
  const baseDate = new Date('2026-06-15T14:00:00Z')

  it('returns finished when matchDate is before today', () => {
    const past = new Date('2026-06-10T14:00:00Z')
    expect(deriveMatchStatus(past.toISOString(), baseDate)).toBe<MatchStatus>('finished')
  })

  it('returns upcoming when matchDate is after today', () => {
    const future = new Date('2026-06-20T14:00:00Z')
    expect(deriveMatchStatus(future.toISOString(), baseDate)).toBe<MatchStatus>('upcoming')
  })

  it('returns live on the same day', () => {
    const sameDay = new Date('2026-06-15T06:00:00Z')
    expect(deriveMatchStatus(sameDay.toISOString(), baseDate)).toBe<MatchStatus>('live')
  })

  it('handles null matchDate as upcoming', () => {
    expect(deriveMatchStatus(null, baseDate)).toBe<MatchStatus>('upcoming')
  })
})
