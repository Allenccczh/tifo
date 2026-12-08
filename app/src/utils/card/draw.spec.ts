import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CardTheme } from './theme'

const getImageInfo = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: { getImageInfo },
}))

const theme: CardTheme = {
  bgColor: '#000000',
  titleColor: '#ffffff',
  statColor: '#ffffff',
  accentColor: '#00ff00',
  surfaceColor: '#111111',
  subtleColor: '#999999',
  lineColor: '#333333',
}

class MockImage {
  static mode: 'success' | 'error' = 'success'
  width = 400
  height = 200
  get naturalWidth() { return this.width }
  get naturalHeight() { return this.height }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null

  set src(_: string) {
    queueMicrotask(() => (MockImage.mode === 'success' ? this.onload?.() : this.onerror?.()))
  }
}

function createContext(drawImage = vi.fn()) {
  return {
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    clip: vi.fn(),
    drawImage,
  }
}

describe('text wrapping', async () => {
  const { wrapText, drawTextLines } = await import('./draw')
  const ctx = { measureText: (text: string) => ({ width: [...text].length * 10 }), fillText: vi.fn() }

  it('keeps explicit newlines, blank lines and every Unicode character', () => {
    expect(wrapText(ctx, '冠军🏆赛季\r\n\r\n第二赛季\n', 30)).toEqual(['冠军🏆', '赛季', '', '第二赛', '季', ''])
  })

  it('wraps long text completely and returns the actual drawing bottom', () => {
    const text = '职业高光'.repeat(100)
    const lines = wrapText(ctx, text, 200)
    expect(lines.join('')).toBe(text)
    expect(lines).toHaveLength(20)
    expect(drawTextLines(ctx, lines, 50, 100, 30)).toBe(700)
    expect(ctx.fillText).toHaveBeenLastCalledWith(lines[19], 50, 670)
  })
})

describe('drawPhoto', async () => {
  const { drawPhoto } = await import('./draw')
  const originalEnvironment = process.env.TARO_ENV

  afterEach(() => {
    MockImage.mode = 'success'
    getImageInfo.mockReset()
    vi.unstubAllGlobals()
    process.env.TARO_ENV = originalEnvironment
  })

  it('draws a placeholder when no photo URL is provided', async () => {
    const ctx = createContext()

    await drawPhoto(ctx, {}, undefined, 10, 20, 100, 100, 12, theme)

    expect(ctx.fillText).toHaveBeenCalledWith('照片', 60, 70)
    expect(ctx.drawImage).not.toHaveBeenCalled()
  })

  it('falls back to a placeholder when an H5 image fails to load', async () => {
    process.env.TARO_ENV = 'h5'
    MockImage.mode = 'error'
    vi.stubGlobal('Image', MockImage)
    const ctx = createContext()

    await drawPhoto(ctx, {}, 'https://example.com/photo.jpg', 10, 20, 100, 100, 12, theme)

    expect(ctx.fillText).toHaveBeenCalledWith('照片', 60, 70)
    expect(ctx.drawImage).not.toHaveBeenCalled()
  })

  it('cover-crops a loaded H5 image into the photo frame', async () => {
    process.env.TARO_ENV = 'h5'
    vi.stubGlobal('Image', MockImage)
    const ctx = createContext()

    await drawPhoto(ctx, {}, 'https://example.com/photo.jpg', 10, 20, 100, 100, 12, theme)

    expect(ctx.drawImage).toHaveBeenCalledWith(expect.any(MockImage), 100, 0, 200, 200, 10, 20, 100, 100)
  })

  it('preserves the entire image for a contained logo or QR code', async () => {
    process.env.TARO_ENV = 'h5'
    vi.stubGlobal('Image', MockImage)
    const ctx = createContext()
    await drawPhoto(ctx, {}, 'https://example.com/qr.png', 10, 20, 100, 100, 0, theme, { fit: 'contain', backgroundColor: '#fff' })
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.any(MockImage), 0, 0, 400, 200, 10, 45, 100, 50)
    expect(ctx.fill).toHaveBeenCalledOnce()
    expect(ctx.stroke).toHaveBeenCalledOnce()
    expect(ctx.clip).toHaveBeenCalledOnce()
  })

  it('uses natural image dimensions rather than its displayed dimensions in H5', async () => {
    process.env.TARO_ENV = 'h5'
    class ScaledImage extends MockImage {
      width = 100
      height = 100
      get naturalWidth() { return 400 }
      get naturalHeight() { return 200 }
    }
    vi.stubGlobal('Image', ScaledImage)
    const ctx = createContext()
    await drawPhoto(ctx, {}, 'https://example.com/image.png', 10, 20, 100, 100, 0, theme, { fit: 'contain', frame: false })
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.any(ScaledImage), 0, 0, 400, 200, 10, 45, 100, 50)
  })

  it.each(['h5', 'weapp'] as const)('draws a frameless image without background, border or corner cropping in %s', async (environment) => {
    process.env.TARO_ENV = environment
    vi.stubGlobal('Image', MockImage)
    getImageInfo.mockResolvedValue({ path: 'wxfile://tmp/image.png', width: 400, height: 200 })
    const image = new MockImage()
    const ctx = createContext()
    await drawPhoto(ctx, { createImage: () => image }, 'https://example.com/image.png', 10, 20, 100, 100, 12, theme, { fit: 'contain', frame: false })
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.any(MockImage), 0, 0, 400, 200, 10, 45, 100, 50)
    expect(ctx.fill).not.toHaveBeenCalled()
    expect(ctx.stroke).not.toHaveBeenCalled()
    expect(ctx.clip).not.toHaveBeenCalled()
  })

  it('uses the WeChat canvas image after getImageInfo resolves', async () => {
    process.env.TARO_ENV = 'weapp'
    getImageInfo.mockResolvedValue({ path: 'wxfile://tmp/photo.jpg', width: 400, height: 200 })
    const image = new MockImage()
    const canvas = { createImage: vi.fn(() => image) }
    const ctx = createContext()

    await drawPhoto(ctx, canvas, 'https://example.com/photo.jpg', 10, 20, 100, 100, 12, theme)

    expect(getImageInfo).toHaveBeenCalledWith({ src: 'https://example.com/photo.jpg' })
    expect(ctx.drawImage).toHaveBeenCalledWith(image, 100, 0, 200, 200, 10, 20, 100, 100)
  })

  it.each([
    { width: 400, height: 200, destination: [10, 45, 100, 50] },
    { width: 200, height: 400, destination: [35, 20, 50, 100] },
  ])('uses native image metadata when the canvas image does not expose its dimensions: %j', async ({ width, height, destination }) => {
    process.env.TARO_ENV = 'weapp'
    getImageInfo.mockResolvedValue({ path: 'wxfile://tmp/image.png', width, height })
    const image = new MockImage()
    image.width = 0
    image.height = 0
    const ctx = createContext()
    await drawPhoto(ctx, { createImage: () => image }, 'https://example.com/image.png', 10, 20, 100, 100, 0, theme, { fit: 'contain', frame: false })
    expect(ctx.drawImage).toHaveBeenCalledWith(image, 0, 0, width, height, ...destination)
  })

  it('uses the canvas image API for ByteDance Mini Program', async () => {
    process.env.TARO_ENV = 'tt'
    getImageInfo.mockResolvedValue({ path: 'ttfile://tmp/photo.jpg', width: 400, height: 200 })
    const image = new MockImage()
    const canvas = { createImage: vi.fn(() => image) }
    const ctx = createContext()

    await drawPhoto(ctx, canvas, 'https://example.com/photo.jpg', 10, 20, 100, 100, 12, theme)

    expect(canvas.createImage).toHaveBeenCalledOnce()
    expect(ctx.drawImage).toHaveBeenCalledWith(image, 100, 0, 200, 200, 10, 20, 100, 100)
  })

  it('preserves the decoded image ratio when it differs from the unrotated metadata', async () => {
    process.env.TARO_ENV = 'weapp'
    getImageInfo.mockResolvedValue({ path: 'wxfile://tmp/photo.jpg', width: 400, height: 200, orientation: 'right' })
    const image = new MockImage()
    image.width = 200
    image.height = 400
    const ctx = createContext()
    await drawPhoto(ctx, { createImage: () => image }, 'https://example.com/photo.jpg', 10, 20, 100, 100, 0, theme, { fit: 'contain', frame: false })
    expect(ctx.drawImage).toHaveBeenCalledWith(image, 0, 0, 200, 400, 35, 20, 50, 100)
  })

  it('falls back to a placeholder when canvas drawing fails', async () => {
    process.env.TARO_ENV = 'h5'
    vi.stubGlobal('Image', MockImage)
    const ctx = createContext(vi.fn(() => { throw new Error('draw failed') }))

    await drawPhoto(ctx, {}, 'https://example.com/photo.jpg', 10, 20, 100, 100, 12, theme)

    expect(ctx.fillText).toHaveBeenCalledWith('照片', 60, 70)
  })
})
