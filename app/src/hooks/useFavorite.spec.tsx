import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const checkGuestMock = vi.fn()
const saveFavoriteMock = vi.fn()
const removeFavoriteMock = vi.fn()
const showToastMock = vi.fn()

vi.mock('@tarojs/taro', () => ({
  default: { showToast: (...args: unknown[]) => showToastMock(...args) },
}))
vi.mock('@/utils/guestGuard', () => ({
  useGuestGuard: () => ({ checkGuest: (...args: unknown[]) => checkGuestMock(...args) }),
}))
vi.mock('@/services/favorite.service', () => ({
  saveFavorite: (...args: unknown[]) => saveFavoriteMock(...args),
  removeFavorite: (...args: unknown[]) => removeFavoriteMock(...args),
}))

import { useFavorite } from './useFavorite'

describe('useFavorite', () => {
  let container: HTMLDivElement
  let root: Root
  let latest!: ReturnType<typeof useFavorite>

  function Harness() {
    latest = useFavorite('player')
    return null
  }

  beforeEach(async () => {
    checkGuestMock.mockReset()
    saveFavoriteMock.mockReset()
    removeFavoriteMock.mockReset()
    showToastMock.mockReset()
    container = document.createElement('div')
    root = createRoot(container)
    await act(async () => root.render(React.createElement(Harness)))
  })

  afterEach(async () => { await act(async () => root.unmount()) })

  it('blocks anonymous users via checkGuest before saving favorite', async () => {
    checkGuestMock.mockResolvedValue(true)
    await act(async () => latest.handleFavorite(10))
    expect(checkGuestMock).toHaveBeenCalledOnce()
    expect(saveFavoriteMock).not.toHaveBeenCalled()
    expect(latest.favorited).toBe(false)
  })

  it('toggles favorite for authenticated users', async () => {
    checkGuestMock.mockResolvedValue(false)
    saveFavoriteMock.mockResolvedValue({ id: 1 })
    removeFavoriteMock.mockResolvedValue({ ok: true })

    await act(async () => latest.handleFavorite(10))
    expect(saveFavoriteMock).toHaveBeenCalledWith('player', 10)
    expect(latest.favorited).toBe(true)

    await act(async () => latest.handleFavorite(10))
    expect(removeFavoriteMock).toHaveBeenCalledWith('player', 10)
    expect(latest.favorited).toBe(false)
  })
})
