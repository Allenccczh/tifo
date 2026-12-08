import { describe, expect, it } from 'vitest'
import { getCompletedUploadUrls, getPersistedUploadUrl, getPersistedUploadUrls, getSelectedFilePath } from './uploadValue'

describe('getSelectedFilePath', () => {
  it('uses the tempFilePath returned by Taro chooseMedia', () => {
    expect(getSelectedFilePath({ tempFilePath: 'blob:http://localhost/logo' })).toBe('blob:http://localhost/logo')
  })

  it('falls back to the path returned by chooseImage', () => {
    expect(getSelectedFilePath({ path: 'wxfile://tmp/logo.png' })).toBe('wxfile://tmp/logo.png')
  })

  it('rejects a file without a usable path', () => {
    expect(() => getSelectedFilePath({})).toThrow('无法读取所选图片，请重新选择')
  })
})

describe('getPersistedUploadUrl', () => {
  it('returns undefined when no file is selected', () => {
    expect(getPersistedUploadUrl(undefined, '球队Logo')).toBeUndefined()
    expect(getPersistedUploadUrl([], '球队Logo')).toBeUndefined()
  })

  it.each(['/uploads/logo.png', 'https://cdn.example.com/logo.png'])(
    'returns a persisted upload URL: %s',
    (url) => {
      expect(getPersistedUploadUrl([{ status: 'success', url }], '球队Logo')).toBe(url)
    },
  )

  it.each([
    { status: 'uploading', url: 'blob:http://localhost/logo' },
    { status: 'error', url: 'blob:http://localhost/logo' },
    { status: 'success', url: 'blob:http://localhost/logo' },
    { status: 'success', url: 'wxfile://tmp/logo.png' },
    { status: 'success', url: 'data:image/png;base64,abc' },
  ])('rejects a non-persisted upload value: $status $url', (file) => {
    expect(() => getPersistedUploadUrl([file], '球队Logo')).toThrow(
      '球队Logo上传失败或尚未完成，请重新选择图片',
    )
  })
})

describe('getPersistedUploadUrls', () => {
  it('returns persisted gallery URLs', () => {
    const urls = ['/uploads/one.png', 'https://cdn.example.com/two.png']
    expect(getPersistedUploadUrls(urls.map((url) => ({ status: 'success', url })), '球队相册')).toEqual(urls)
  })

  it.each([
    { status: 'uploading', url: 'http://tmp/one.png' },
    { status: 'error', url: 'blob:http://localhost/two' },
    { status: 'success', url: 'http://tmp/three.png' },
  ])('rejects a gallery containing an incomplete item: $status $url', (file) => {
    expect(() => getPersistedUploadUrls([{ status: 'success', url: '/uploads/one.png' }, file], '球队相册'))
      .toThrow('球队相册存在上传失败或尚未完成的图片，请重新选择')
  })
})

describe('getCompletedUploadUrls', () => {
  it('keeps only completed persistent URLs for draft storage', () => {
    expect(getCompletedUploadUrls([
      { status: 'success', url: '/uploads/one.png' },
      { status: 'uploading', url: 'http://tmp/two.png' },
      { status: 'error', url: 'blob:http://localhost/three' },
    ])).toEqual(['/uploads/one.png'])
  })
})
