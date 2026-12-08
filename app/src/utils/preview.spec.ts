import { beforeEach, describe, expect, it, vi } from 'vitest'

const previewImageMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: { previewImage: previewImageMock },
}))

vi.mock('./request', () => ({
  resolveFileUrl: (url?: string | null) => {
    if (!url) return ''
    if (url.startsWith('http')) return url
    return `https://srv${url}`
  },
}))

describe('previewImage', async () => {
  const { previewImage } = await import('./preview')

  beforeEach(() => previewImageMock.mockReset())

  it('no-ops when there is no image', () => {
    previewImage('')
    previewImage(null)
    previewImage(undefined)
    previewImage([])
    previewImage([null, undefined, ''])
    expect(previewImageMock).not.toHaveBeenCalled()
  })

  it('previews a single resolved url', () => {
    previewImage('/uploads/a.jpg')
    expect(previewImageMock).toHaveBeenCalledWith({
      urls: ['https://srv/uploads/a.jpg'],
      current: 'https://srv/uploads/a.jpg',
    })
  })

  it('previews a gallery starting at the chosen url', () => {
    previewImage(['/uploads/a.jpg', '/uploads/b.jpg'], '/uploads/b.jpg')
    expect(previewImageMock).toHaveBeenCalledWith({
      urls: ['https://srv/uploads/a.jpg', 'https://srv/uploads/b.jpg'],
      current: 'https://srv/uploads/b.jpg',
    })
  })

  it('drops falsy entries and keeps absolute urls', () => {
    previewImage(['https://cdn/x.png', null, '/uploads/c.jpg'])
    expect(previewImageMock).toHaveBeenCalledWith({
      urls: ['https://cdn/x.png', 'https://srv/uploads/c.jpg'],
      current: 'https://cdn/x.png',
    })
  })

  it('falls back to first url when current is not in the list', () => {
    previewImage(['/uploads/a.jpg'], '/uploads/missing.jpg')
    expect(previewImageMock).toHaveBeenCalledWith({
      urls: ['https://srv/uploads/a.jpg'],
      current: 'https://srv/uploads/a.jpg',
    })
  })
})
