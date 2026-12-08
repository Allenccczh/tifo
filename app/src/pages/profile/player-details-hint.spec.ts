import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayerProfile } from '@/types'
const storage = vi.hoisted(() => new Map<string, unknown>())
vi.mock('@tarojs/taro', () => ({ default: {
  getStorageSync: (key: string) => storage.get(key),
  setStorageSync: (key: string, value: unknown) => storage.set(key, value),
} }))
import { hasSavedPlayerDetails, markPlayerDetailsSaved } from './player-details-hint'

const created = {
  id: 1, userId: 7, realName: '创建角色时填写的姓名', gender: 2, nationality: '中国',
  birthDate: '2000-01-01T00:00:00.000Z', height: 170, weight: 65, preferredFoot: '右脚',
  hukouProvince: '', matchTypes: [], isVerified: false, auditStatus: 0, createdAt: '', updatedAt: '',
} as PlayerProfile

describe('player certification completion hint', () => {
  beforeEach(() => storage.clear())
  it('does not count creation defaults, empty arrays, scores, audit or identity verification as form data', () => {
    expect(hasSavedPlayerDetails({ ...created, profileScore: 35, auditStatus: 1, isVerified: true, identityVerifiedAt: '2026-11-17', matchTypes: '[]', positions: [] })).toBe(false)
  })
  it.each<Partial<PlayerProfile>>([
    { educationDetail: '足球训练' }, { hukouProvince: '上海市' }, { residenceLocation: '浙江省台州市' },
    { height: 181 }, { weight: 71 }, { preferredFoot: '左脚' }, { birthDate: '1990-01-01' },
    { nationality: '法国' }, { playedLastYear: false }, { proHighlights: ['联赛冠军'] },
    { matchTypes: '["11人制"]' }, { careers: [{ category: 'amateur', teamName: '测试球队' }] },
  ])('recognizes existing saved data: %j', fields => {
    expect(hasSavedPlayerDetails({ ...created, ...fields })).toBe(true)
  })
  it('remembers even a save to default-valued fields and isolates other accounts', () => {
    markPlayerDetailsSaved(7)
    expect(hasSavedPlayerDetails(created)).toBe(true)
    expect(hasSavedPlayerDetails({ ...created, userId: 8 })).toBe(false)
  })
})
