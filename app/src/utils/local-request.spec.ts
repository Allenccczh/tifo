import { expect, test } from 'vitest'
import { localRequest } from './local-request'

test('offline home, details, banner and referral claim', () => {
  const get = (url: string): any => localRequest('GET', url)
  for (const path of ['/jobs', '/players', '/teams']) {
    expect(get(path).items[0]).toEqual(get(path + '/1'))
  }
  expect(localRequest('POST', '/discovery/teams-agents/search', { regions: [] })).toEqual(get('/discovery/teams-agents'))
  expect(get('/discovery/teams-agents').items[0].profile).toEqual(get('/teams/1'))
  expect(get('/players?positionIds=1').total).toBe(2)
  expect(get('/ad-banners').items[0].linkValue).toBe('/pages/common/referral/referral')
  expect(get('/referrals/tasks').claimableCount).toBe(1)
  localRequest('POST', '/referrals/rewards/claim')
  expect(get('/referrals/tasks').claimableCount).toBe(0)
  expect(() => localRequest('POST', '/files/upload')).toThrow()
})
