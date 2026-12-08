import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

let shouldThrow = true

function Flaky() {
  if (shouldThrow) {
    throw new Error('boom')
  }
  return <div data-testid="ok">ok</div>
}

// `showErrorDetail` is resolved at module load from NODE_ENV, so the module (and
// the Taro mock it closes over) has to be re-imported per environment.
async function loadBoundary(nodeEnv = 'development') {
  vi.stubEnv('NODE_ENV', nodeEnv)
  vi.resetModules()
  const { default: ErrorBoundary } = await import('./error-boundary')
  const Taro = (await import('@tarojs/taro')).default
  return { ErrorBoundary, reLaunchMock: Taro.reLaunch as unknown as ReturnType<typeof vi.fn> }
}

describe('ErrorBoundary', () => {
  let container: HTMLDivElement
  let root: Root
  let consoleSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    shouldThrow = true
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.removeChild(container)
    consoleSpy.mockRestore()
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  async function render(child: React.ReactNode, nodeEnv?: string) {
    const loaded = await loadBoundary(nodeEnv)
    act(() => {
      root.render(<loaded.ErrorBoundary>{child}</loaded.ErrorBoundary>)
    })
    return loaded
  }

  function click(selector: string) {
    const el = container.querySelector(selector) as HTMLElement
    act(() => {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
  }

  it('renders children when no error is thrown', async () => {
    shouldThrow = false
    await render(<Flaky />)
    expect(container.querySelector('[data-testid="ok"]')).not.toBeNull()
    expect(container.textContent).not.toContain('比赛暂停了')
  })

  it('renders the fallback UI when a child throws during render', async () => {
    await render(<Flaky />)
    expect(container.textContent).toContain('比赛暂停了')
    expect(container.textContent).toContain('boom')
  })

  // Fail-closed: only an explicit development build may surface raw error text,
  // so any other environment must show the fallback without internal detail.
  it.each(['production', 'staging', 'test', ''])('hides the raw error message when NODE_ENV is %o', async (nodeEnv) => {
    await render(<Flaky />, nodeEnv)
    expect(container.textContent).toContain('比赛暂停了')
    expect(container.textContent).not.toContain('boom')
  })

  it('recovers and re-renders children when retry is tapped', async () => {
    await render(<Flaky />)
    expect(container.textContent).toContain('比赛暂停了')

    shouldThrow = false
    click('.error-fallback__btn--primary')

    expect(container.querySelector('[data-testid="ok"]')).not.toBeNull()
    expect(container.textContent).not.toContain('比赛暂停了')
  })

  it('reLaunches to home and only clears the error after navigation completes', async () => {
    const { reLaunchMock } = await render(<Flaky />)
    // The crashed page still throws; tapping return-home must NOT synchronously
    // reset (which would re-mount the still-broken page and keep the fallback up).
    click('.error-fallback__btn--ghost')

    expect(reLaunchMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/pages/home/home', complete: expect.any(Function) }),
    )
    // error still set -> fallback still shown, no re-throw of the crashed page
    expect(container.textContent).toContain('比赛暂停了')

    // Simulate Taro firing `complete` once the home page has replaced the crashed one
    shouldThrow = false
    const { complete } = reLaunchMock.mock.calls[0][0]
    act(() => complete())

    expect(container.querySelector('[data-testid="ok"]')).not.toBeNull()
    expect(container.textContent).not.toContain('比赛暂停了')
  })
})
