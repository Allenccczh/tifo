import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialTabState } from '../home-filtering'
import { useListHook } from './useListHook'

describe('browse list resets', () => {
  let container: HTMLDivElement
  let root: Root
  let result: ReturnType<typeof useListHook<number>>
  const fetcher = vi.fn()
  const buildParams = ({ keyword }: typeof state) => ({ keyword })
  const state = createInitialTabState().player
  function Harness() {
    result = useListHook<number>(buildParams, fetcher)
    return null
  }
  beforeEach(() => {
    fetcher.mockReset()
    container = document.createElement('div')
    root = createRoot(container)
    act(() => root.render(<Harness />))
  })
  afterEach(() => { act(() => root.unmount()); container.remove() })

  it('advances the list key after replacement with one or zero results, retaining it during pagination', async () => {
    fetcher.mockResolvedValueOnce({ items: [1, 2], total: 4 })
    await act(async () => { await result.load(state) })
    expect(result.listVersion).toBe(1)
    fetcher.mockResolvedValueOnce({ items: [3, 4], total: 4 })
    await act(async () => { await result.loadMore() })
    expect(result.items).toEqual([1, 2, 3, 4])
    expect(result.listVersion).toBe(1)
    expect(fetcher).toHaveBeenLastCalledWith({ page: 2, keyword: state.keyword })
    fetcher.mockResolvedValueOnce({ items: [12], total: 1 })
    await act(async () => { await result.refresh(state) })
    expect(result.items).toEqual([12])
    expect(result.listVersion).toBe(2)
    fetcher.mockResolvedValueOnce({ items: [], total: 0 })
    await act(async () => { await result.refresh(state) })
    expect(result.items).toEqual([])
    expect(result.loading).toBe(false)
    expect(result.listVersion).toBe(3)
  })

  it('retains the current list and version on a failed reset', async () => {
    fetcher.mockResolvedValueOnce({ items: [12], total: 1 })
    await act(async () => { await result.refresh(state) })
    fetcher.mockRejectedValueOnce(new Error('network failed'))
    await act(async () => { await result.refresh(state) })
    expect(result.items).toEqual([12])
    expect(result.listVersion).toBe(1)
    expect(result.failedPage).toBe(1)
    expect(result.refreshing).toBe(false)
  })

  it('retries cursor pagination with the applied query and resets the cursor on refresh', async () => {
    fetcher.mockResolvedValueOnce({ items: [1], nextCursor: 'next' })
    await act(async () => { await result.load(state) })
    expect(result.hasMore).toBe(true)

    fetcher.mockRejectedValueOnce(new Error('network failed'))
    await act(async () => { await result.loadMore() })
    expect(result.failedPage).toBe(2)
    expect(result.items).toEqual([1])

    fetcher.mockResolvedValueOnce({ items: [2], nextCursor: null })
    await act(async () => { await result.loadMore() })
    expect(fetcher).toHaveBeenLastCalledWith({ page: 2, keyword: state.keyword, cursor: 'next' })
    expect(result.items).toEqual([1, 2])
    expect(result.hasMore).toBe(false)
    expect(result.loadMore()).toBeUndefined()

    fetcher.mockResolvedValueOnce({ items: [], nextCursor: null })
    await act(async () => { await result.refresh({ ...state, keyword: 'new' }) })
    expect(fetcher).toHaveBeenLastCalledWith({ page: 1, keyword: 'new' })
    expect(result.items).toEqual([])
  })

  it('shares one pending first page between repeated tab loads and pull-to-refresh', async () => {
    let resolveFirst!: (value: { items: number[]; total: number }) => void
    fetcher.mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
    let request!: Promise<void>
    await act(async () => {
      request = result.load(state)
      expect(result.load({ ...state })).toBe(request)
      expect(result.refresh(state)).toBe(request)
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(result.refreshing).toBe(true)
    await act(async () => { resolveFirst({ items: [12], total: 1 }); await request })
    expect(result.items).toEqual([12])
    expect(result.listVersion).toBe(1)
    expect(result.refreshing).toBe(false)
  })

  it('ignores stale responses and waits for the replacement query before ending refresh', async () => {
    let resolveOld!: (value: { items: number[]; total: number }) => void
    let resolveNew!: (value: { items: number[]; total: number }) => void
    fetcher.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
    fetcher.mockImplementationOnce(() => new Promise(resolve => { resolveNew = resolve }))
    let oldRequest!: Promise<void>
    await act(async () => {
      oldRequest = result.refresh(state)
      void result.load({ ...state, keyword: 'new query' })
    })
    await act(async () => { resolveOld({ items: [1, 2], total: 2 }) })
    expect(result.refreshing).toBe(true)
    expect(result.listVersion).toBe(0)
    await act(async () => { resolveNew({ items: [12], total: 2 }); await oldRequest })
    expect(result.items).toEqual([12])
    expect(result.listVersion).toBe(1)
    expect(result.refreshing).toBe(false)
    fetcher.mockResolvedValueOnce({ items: [13], total: 2 })
    await act(async () => { await result.loadMore() })
    expect(fetcher).toHaveBeenLastCalledWith({ page: 2, keyword: 'new query' })
    expect(result.items).toEqual([12, 13])
  })
})
