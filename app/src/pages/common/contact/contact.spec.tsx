import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const setClipboardDataMock = vi.fn((..._args: unknown[]) => Promise.resolve())
const showToastMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    setClipboardData: (...a: unknown[]) => setClipboardDataMock(...a),
    showToast: (...a: unknown[]) => showToastMock(...a),
  },
}))

vi.mock('@tarojs/components', () => ({
  View: (props: { children?: React.ReactNode; className?: string }) =>
    React.createElement('div', { className: props.className }, props.children),
  Text: (props: { children?: React.ReactNode; className?: string }) =>
    React.createElement('span', { className: props.className }, props.children),
  Image: (props: { className?: string; src?: string; showMenuByLongpress?: boolean }) =>
    React.createElement('img', {
      className: props.className,
      src: props.src,
      'data-longpress-menu': props.showMenuByLongpress ? 'true' : undefined,
    }),
  Button: (props: { children?: React.ReactNode; className?: string; onClick?: () => void }) =>
    React.createElement('button', { className: props.className, onClick: props.onClick }, props.children),
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Popup: (props: { visible?: boolean; children?: React.ReactNode; onClose?: () => void }) =>
    props.visible
      ? React.createElement(
          'div',
          { 'data-testid': 'qr-popup' },
          React.createElement('button', { 'data-testid': 'popup-mask-close', onClick: props.onClose }, 'mask-close'),
          props.children,
        )
      : null,
}))

const flush = async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

describe('ContactPage', async () => {
  const { default: ContactPage, ASSISTANT_CHANNEL, FOLLOW_CHANNELS, formatCopyToast } = await import('./contact')
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    setClipboardDataMock.mockReset()
    setClipboardDataMock.mockResolvedValue(undefined)
    showToastMock.mockReset()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => { root.unmount() })
    container.remove()
  })

  const render = async () => {
    await act(async () => { root.render(React.createElement(ContactPage)) })
    await flush()
  }

  const findButton = (text: string, index = 0) =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('button')).filter((b) => b.textContent === text)[index]

  it('renders the hero banner, official assistant card, and four follow channels', async () => {
    await render()
    expect(container.querySelector<HTMLImageElement>('.contact-hero__image')?.getAttribute('src')).toBeTruthy()
    expect(container.textContent).toContain('找踢官方助手')
    expect(container.textContent).toContain('ZHAOTFINDTEAM')
    expect(container.textContent).toContain('活动咨询 · 使用帮助 · 意见反馈 · 商务合作')
    expect(container.textContent).toContain('关注我们')
    const rows = Array.from(container.querySelectorAll('.contact-channel'))
    expect(rows).toHaveLength(4)
    expect(rows.filter((row) => row.textContent?.includes('二维码'))).toHaveLength(2)
    expect(container.textContent).toContain('复制后，前往对应平台搜索')
  })

  it('copies the official assistant WeChat ID and shows guidance toast', async () => {
    await render()
    await act(async () => { findButton('复制微信号').click() })
    await flush()
    expect(setClipboardDataMock).toHaveBeenCalledWith({ data: ASSISTANT_CHANNEL.copyValue })
    expect(showToastMock).toHaveBeenCalledWith({
      title: formatCopyToast(ASSISTANT_CHANNEL),
      icon: 'none',
      duration: 2500,
    })
  })

  it('copies each follow channel value with platform-specific guidance toast', async () => {
    await render()
    const rows = Array.from(container.querySelectorAll('.contact-channel'))
    for (let i = 0; i < FOLLOW_CHANNELS.length; i++) {
      const channel = FOLLOW_CHANNELS[i]
      const copyBtn = Array.from(rows[i].querySelectorAll<HTMLButtonElement>('button'))
        .find((b) => b.textContent === channel.copyLabel)!
      await act(async () => { copyBtn.click() })
      await flush()
      expect(setClipboardDataMock).toHaveBeenLastCalledWith({ data: channel.copyValue })
      expect(showToastMock).toHaveBeenLastCalledWith({
        title: formatCopyToast(channel),
        icon: 'none',
        duration: 2500,
      })
    }
  })

  it('opens and closes QR popups via button and mask overlay with longpress support', async () => {
    await render()
    expect(container.querySelector('[data-testid="qr-popup"]')).toBeNull()

    await act(async () => { findButton('查看二维码').click() })
    let popup = container.querySelector('[data-testid="qr-popup"]')!
    expect(popup.textContent).toContain('找踢官方助手 · ZHAOTFINDTEAM')
    let img = popup.querySelector<HTMLImageElement>('.contact-qr-popup__image')!
    expect(img.getAttribute('data-longpress-menu')).toBe('true')
    expect(img.className).not.toContain('contact-qr-popup__image--square')

    await act(async () => { findButton('关闭').click() })
    expect(container.querySelector('[data-testid="qr-popup"]')).toBeNull()

    await act(async () => { findButton('二维码', 0).click() })
    popup = container.querySelector('[data-testid="qr-popup"]')!
    expect(popup.textContent).toContain('微信订阅号 · 找踢 Find Team')
    img = popup.querySelector<HTMLImageElement>('.contact-qr-popup__image')!
    expect(img.className).toContain('contact-qr-popup__image--square')

    await act(async () => { container.querySelector<HTMLButtonElement>('[data-testid="popup-mask-close"]')!.click() })
    expect(container.querySelector('[data-testid="qr-popup"]')).toBeNull()

    await act(async () => { findButton('二维码', 1).click() })
    popup = container.querySelector('[data-testid="qr-popup"]')!
    expect(popup.textContent).toContain('微信服务号 · 找踢 Find Team服务')
  })

  it('shows fallback toast when clipboard copy fails', async () => {
    setClipboardDataMock.mockRejectedValueOnce(new Error('denied'))
    await render()
    await act(async () => { findButton('复制微信号').click() })
    await flush()
    expect(container.textContent).toContain('请长按下方文字复制' + ASSISTANT_CHANNEL.copyValue)
    expect(showToastMock).toHaveBeenCalledWith({ title: '复制失败，请长按账号复制', icon: 'none' })
  })
})
