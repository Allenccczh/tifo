import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/utils/request', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}))

import { get, post, put, del } from '@/utils/request'
import * as svc from './application.service'

describe('application.service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('create posts to /applications', async () => {
    await svc.createApplication({ teamId: 3, resumeType: 'profile_link' })
    expect(post).toHaveBeenCalledWith('/applications', { teamId: 3, resumeType: 'profile_link' })
  })

  it('getMyApplications hits /applications/mine', async () => {
    await svc.getMyApplications()
    expect(get).toHaveBeenCalledWith('/applications/mine')
  })

  it('getApplicationsByJob hits /applications/by-job/:id', async () => {
    await svc.getApplicationsByJob(5)
    expect(get).toHaveBeenCalledWith('/applications/by-job/5')
  })

  it('getApplicationsUnreadCount hits /applications/mine/unread-count', async () => {
    await svc.getApplicationsUnreadCount()
    expect(get).toHaveBeenCalledWith('/applications/mine/unread-count')
  })

  it('decideApplication puts to /applications/:id/decide', async () => {
    await svc.decideApplication(9, 'reject', '位置已满')
    expect(put).toHaveBeenCalledWith('/applications/9/decide', { action: 'reject', reason: '位置已满' })
  })

  it('withdrawApplication deletes /applications/:id', async () => {
    await svc.withdrawApplication(9)
    expect(del).toHaveBeenCalledWith('/applications/9')
  })
})
