import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const makePhoneCallMock = vi.fn(() => Promise.resolve())
const setClipboardDataMock = vi.fn(() => Promise.resolve())
const showToastMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: {
    makePhoneCall: (...a: unknown[]) => makePhoneCallMock(...a),
    setClipboardData: (...a: unknown[]) => setClipboardDataMock(...a),
    showToast: (...a: unknown[]) => showToastMock(...a),
  },
}))

vi.mock('@tarojs/components', () => ({
  View: (props: { children?: React.ReactNode; className?: string }) =>
    React.createElement('div', { className: props.className }, props.children),
  Text: (props: { children?: React.ReactNode; className?: string }) =>
    React.createElement('span', { className: props.className }, props.children),
  Button: (props: { children?: React.ReactNode; openType?: string }) =>
    React.createElement('button', { 'data-open-type': props.openType }, props.children),
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  CellGroup: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
  Cell: (props: { title?: string; extra?: string; onClick?: () => void }) =>
    React.createElement(
      'div',
      { 'data-testid': `cell-${props.title}`, onClick: props.onClick },
      `${props.title} ${props.extra ?? ''}`,
    ),
}))

const flush = async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
}

describe('ContactPage', async () => {
  const { default: ContactPage } = await import('./contact')
  const { CONTACT } = await import('../legal/legal-content')
  let container: HTMLDivElement

  beforeEach(() => {
    makePhoneCallMock.mockClear()
    setClipboardDataMock.mockClear()
    showToastMock.mockClear()
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => { document.body.removeChild(container) })

  const render = async () => {
    await act(async () => { createRoot(container).render(React.createElement(ContactPage)) })
    await flush()
  }

  it('calls the customer-service phone when the phone cell is tapped', async () => {
    await render()
    const cell = container.querySelector('[data-testid="cell-客服电话"]') as HTMLElement
    await act(async () => { cell.click() })
    expect(makePhoneCallMock).toHaveBeenCalledWith({ phoneNumber: CONTACT.phone })
  })

  it('copies the email to clipboard when the email cell is tapped', async () => {
    await render()
    const cell = container.querySelector('[data-testid="cell-客服邮箱"]') as HTMLElement
    await act(async () => { cell.click() })
    await flush()
    expect(setClipboardDataMock).toHaveBeenCalledWith({ data: CONTACT.email })
  })

  it('exposes a contact open-type button for the mini program', async () => {
    await render()
    const btn = container.querySelector('[data-open-type="contact"]')
    expect(btn).toBeTruthy()
  })
})
