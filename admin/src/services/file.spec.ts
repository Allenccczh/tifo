vi.mock('@/services/request', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))

import request from '@/services/request'
import { getFiles, restoreFiles } from '@/services/file'

describe('file service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getFiles calls GET /admin/files with params', async () => {
    vi.mocked(request.get).mockResolvedValue({ items: [], total: 0 })
    await getFiles({ page: 1, pageSize: 20 })
    expect(request.get).toHaveBeenCalledWith('/admin/files', { params: { page: 1, pageSize: 20 } })
  })

  it('restoreFiles calls POST /admin/files/restore', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await restoreFiles()
    expect(request.post).toHaveBeenCalledWith('/admin/files/restore', null, { params: undefined })
  })

  it('restoreFiles passes fileRecordId when provided', async () => {
    vi.mocked(request.post).mockResolvedValue({})
    await restoreFiles(42)
    expect(request.post).toHaveBeenCalledWith('/admin/files/restore', null, { params: { fileRecordId: 42 } })
  })
})
