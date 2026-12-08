import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { PrivacyResolve } from '@/utils/privacy'
import { PRIVACY_AGREE_BUTTON_ID } from '@/utils/privacy'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let capturedListener: ((resolve: PrivacyResolve) => void) | undefined
const supportsMock = vi.fn(() => true)
const onNeedMock = vi.fn((listener: (resolve: PrivacyResolve) => void) => {
  capturedListener = listener
})

vi.mock('@/utils/privacy', () => ({
  PRIVACY_AGREE_BUTTON_ID: 'privacy-agree-btn',
  supportsPrivacyCheck: () => supportsMock(),
  onNeedPrivacyAuthorization: (listener: (resolve: PrivacyResolve) => void) => onNeedMock(listener),
}))

describe('usePrivacyCheck', async () => {
  const { usePrivacyCheck } = await import('./usePrivacyCheck')

  let root: Root
  const result: { current: ReturnType<typeof usePrivacyCheck> } = { current: null as never }

  function render() {
    function Harness() {
      result.current = usePrivacyCheck()
      return null
    }
    act(() => {
      root.render(React.createElement(Harness))
    })
  }

  beforeEach(() => {
    capturedListener = undefined
    supportsMock.mockReturnValue(true)
    onNeedMock.mockClear()
    root = createRoot(document.createElement('div'))
    render()
  })

  afterEach(() => {
    act(() => root.unmount())
  })

  it('registers the listener once and starts hidden', () => {
    expect(onNeedMock).toHaveBeenCalledTimes(1)
    expect(result.current.visible).toBe(false)
  })

  it('shows the popup when authorization is needed', () => {
    act(() => capturedListener?.(vi.fn()))
    expect(result.current.visible).toBe(true)
  })

  it('resolves agree with the button id and hides the popup', () => {
    const resolve = vi.fn()
    act(() => capturedListener?.(resolve))
    act(() => result.current.agree())

    expect(resolve).toHaveBeenCalledWith({ event: 'agree', buttonId: PRIVACY_AGREE_BUTTON_ID })
    expect(result.current.visible).toBe(false)
  })

  it('resolves disagree and hides the popup', () => {
    const resolve = vi.fn()
    act(() => capturedListener?.(resolve))
    act(() => result.current.disagree())

    expect(resolve).toHaveBeenCalledWith({ event: 'disagree', buttonId: undefined })
    expect(result.current.visible).toBe(false)
  })

  it('does not register a listener when the platform is unsupported', () => {
    onNeedMock.mockClear()
    supportsMock.mockReturnValue(false)

    const localRoot = createRoot(document.createElement('div'))
    function Harness() {
      usePrivacyCheck()
      return null
    }
    act(() => localRoot.render(React.createElement(Harness)))

    expect(onNeedMock).not.toHaveBeenCalled()
    act(() => localRoot.unmount())
  })
})
