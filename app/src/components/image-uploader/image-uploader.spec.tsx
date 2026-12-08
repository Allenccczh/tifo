import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Taro from '@tarojs/taro'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const resolveFileUrlMock = vi.fn((url?: string | null) => {
  if (!url || url.startsWith('http')) return url ?? ''
  return `http://server.example${url}`
})

vi.mock('@tarojs/taro', () => ({ default: { chooseImage: vi.fn() } }))

vi.mock('@nutui/nutui-react-taro', () => ({
  Cell: (props: { title?: string; extra?: React.ReactNode }) =>
    React.createElement('div', null, props.title, props.extra),
  Button: (props: { children?: React.ReactNode; onClick?: () => void }) =>
    React.createElement('button', { onClick: props.onClick }, props.children),
  Loading: () => React.createElement('div', null, 'loading'),
}))

vi.mock('@/services/file.service', () => ({ uploadFile: vi.fn() }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: resolveFileUrlMock }))
vi.mock('@/components/upload-hint/upload-hint', () => ({ default: () => null }))

describe('ImageUploader', async () => {
  const { default: ImageUploader } = await import('./image-uploader')
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    resolveFileUrlMock.mockClear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.removeChild(container)
  })

  function render(value: string, label?: string, removable = false, onChange = vi.fn()) {
    act(() => {
      root.render(React.createElement(ImageUploader, { value, label, removable, onChange }))
    })
  }

  it('resolves server-relative upload paths for thumbnails', () => {
    render('/uploads/poster.png', '海报照片')

    expect(container.querySelector('img')?.getAttribute('src')).toBe('http://server.example/uploads/poster.png')
    expect(resolveFileUrlMock).toHaveBeenCalledWith('/uploads/poster.png')
  })

  it('preserves local temporary paths and absolute URLs', () => {
    render('wxfile://tmp/poster.png')
    expect(container.querySelector('img')?.getAttribute('src')).toBe('wxfile://tmp/poster.png')
    expect(resolveFileUrlMock).not.toHaveBeenCalled()

    render('https://cdn.example.com/poster.png')
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://cdn.example.com/poster.png')
  })

  it('clears an opted-in photo without opening the image picker', () => {
    const onChange = vi.fn()
    render('/uploads/poster.png', '海报照片', true, onChange)

    act(() => container.querySelector('button')?.click())

    expect(onChange).toHaveBeenCalledWith('')
    expect(Taro.chooseImage).not.toHaveBeenCalled()
    render('', '海报照片', true, onChange)
    expect(container.textContent).not.toContain('删除照片')
  })

  it('keeps other upload fields unchanged unless removal is enabled', () => {
    render('/uploads/social.png', '社交二维码')

    expect(container.textContent).not.toContain('删除照片')
  })
})
