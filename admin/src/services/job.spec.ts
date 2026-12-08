import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/services/request', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

import request from '@/services/request'
import { getJobs, getJobDetail, createJob, editJob, deleteJob, auditJob } from '@/services/job'

describe('job service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getJobs calls GET /admin/jobs', async () => {
    vi.mocked(request.get).mockResolvedValue({ items: [], total: 0 })
    await getJobs({ page: 1 })
    expect(request.get).toHaveBeenCalledWith('/admin/jobs', { params: { page: 1 } })
  })

  it('getJobDetail calls GET /admin/jobs/:id', async () => {
    vi.mocked(request.get).mockResolvedValue({ id: 1 })
    await getJobDetail(1)
    expect(request.get).toHaveBeenCalledWith('/admin/jobs/1')
  })

  it('createJob calls POST /admin/jobs', async () => {
    vi.mocked(request.post).mockResolvedValue({ id: 1 })
    await createJob({ title: 't' })
    expect(request.post).toHaveBeenCalledWith('/admin/jobs', { title: 't' })
  })

  it('editJob calls PUT /admin/jobs/:id', async () => {
    vi.mocked(request.put).mockResolvedValue({ id: 1 })
    await editJob(1, { title: 't2' })
    expect(request.put).toHaveBeenCalledWith('/admin/jobs/1', { title: 't2' })
  })

  it('deleteJob calls DELETE /admin/jobs/:id', async () => {
    vi.mocked(request.delete).mockResolvedValue({})
    await deleteJob(1)
    expect(request.delete).toHaveBeenCalledWith('/admin/jobs/1')
  })

  it('auditJob sends action + reason', async () => {
    vi.mocked(request.post).mockResolvedValue({ id: 1 })
    await auditJob(7, 'reject', 'bad content')
    expect(request.post).toHaveBeenCalledWith('/admin/jobs/7/audit', { action: 'reject', reason: 'bad content' })
  })
})
