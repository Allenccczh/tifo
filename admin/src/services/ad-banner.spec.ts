vi.mock('@/services/request', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

import request from '@/services/request'
import {
  getAdBanners,
  getAdBannerDetail,
  createAdBanner,
  editAdBanner,
  deleteAdBanner,
} from '@/services/ad-banner'

describe('ad-banner service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getAdBanners calls GET /admin/ad-banners', async () => {
    vi.mocked(request.get).mockResolvedValue({ items: [], total: 0 })
    await getAdBanners()
    expect(request.get).toHaveBeenCalledWith('/admin/ad-banners')
  })

  it('getAdBannerDetail calls GET /admin/ad-banners/:id', async () => {
    vi.mocked(request.get).mockResolvedValue({ id: 1 })
    await getAdBannerDetail(1)
    expect(request.get).toHaveBeenCalledWith('/admin/ad-banners/1')
  })

  it('createAdBanner calls POST /admin/ad-banners', async () => {
    vi.mocked(request.post).mockResolvedValue({ id: 1 })
    await createAdBanner({ imageUrl: 'https://example.com/a.png' })
    expect(request.post).toHaveBeenCalledWith('/admin/ad-banners', { imageUrl: 'https://example.com/a.png' })
  })

  it('editAdBanner calls PUT /admin/ad-banners/:id', async () => {
    vi.mocked(request.put).mockResolvedValue({ id: 1 })
    await editAdBanner(1, { enabled: false })
    expect(request.put).toHaveBeenCalledWith('/admin/ad-banners/1', { enabled: false })
  })

  it('deleteAdBanner calls DELETE /admin/ad-banners/:id', async () => {
    vi.mocked(request.delete).mockResolvedValue({})
    await deleteAdBanner(1)
    expect(request.delete).toHaveBeenCalledWith('/admin/ad-banners/1')
  })
})
