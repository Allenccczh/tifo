vi.mock('@/services/request', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

import request from '@/services/request'
import {
  batchCreateReferralRewardLinks,
  deleteReferralRewardLink,
  getReferralRewardLinks,
  isValidHttpUrl,
  parseBatchRewardUrls,
} from '@/services/referral-reward'

describe('referral-reward service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('parseBatchRewardUrls splits newlines and Chinese/English commas and strips quotes', () => {
    const raw = `
      “http://shop.example.com/#/goodsDetail/a?goodId=1&goodsCode=AAA”，“http://shop.example.com/#/goodsDetail/a?goodId=1&goodsCode=BBB”
      https://shop.example.com/redeem?code=CCC
    `
    expect(parseBatchRewardUrls(raw)).toEqual([
      'http://shop.example.com/#/goodsDetail/a?goodId=1&goodsCode=AAA',
      'http://shop.example.com/#/goodsDetail/a?goodId=1&goodsCode=BBB',
      'https://shop.example.com/redeem?code=CCC',
    ])
  })

  it('isValidHttpUrl validates http and https links only and enforces length/whitespace rules', () => {
    expect(isValidHttpUrl('http://shop.example.com/#/goodsDetail/a?goodsCode=1')).toBe(true)
    expect(isValidHttpUrl('https://shop.example.com/a')).toBe(true)
    expect(isValidHttpUrl('http://shop.example.com/a b')).toBe(false)
    expect(isValidHttpUrl('http://shop.example.com/\t/a')).toBe(false)
    expect(isValidHttpUrl(`https://shop.example.com/${'a'.repeat(1000)}`)).toBe(false)
    expect(isValidHttpUrl('ftp://shop.example.com/a')).toBe(false)
    expect(isValidHttpUrl('not-a-url')).toBe(false)
  })

  it('getReferralRewardLinks calls GET /admin/referral-rewards', async () => {
    vi.mocked(request.get).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      stats: { total: 0, available: 0, assigned: 0 },
    })
    await getReferralRewardLinks({ status: 'assigned', keyword: '138', page: 2, pageSize: 10 })
    expect(request.get).toHaveBeenCalledWith('/admin/referral-rewards', {
      params: { status: 'assigned', keyword: '138', page: 2, pageSize: 10 },
    })
  })

  it('batchCreateReferralRewardLinks posts urls and note', async () => {
    vi.mocked(request.post).mockResolvedValue({ totalSubmitted: 1, createdCount: 1, skippedDuplicateCount: 0 })
    await batchCreateReferralRewardLinks({ urls: ['http://shop.example.com/1'], note: '批次1' })
    expect(request.post).toHaveBeenCalledWith('/admin/referral-rewards/batch', {
      urls: ['http://shop.example.com/1'],
      note: '批次1',
    })
  })

  it('deleteReferralRewardLink calls DELETE by id', async () => {
    vi.mocked(request.delete).mockResolvedValue({ ok: true })
    await deleteReferralRewardLink(12)
    expect(request.delete).toHaveBeenCalledWith('/admin/referral-rewards/12')
  })
})
