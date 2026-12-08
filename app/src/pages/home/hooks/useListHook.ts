import { useState, useCallback, useRef } from 'react'
import type { HomeTabState } from '../home-filtering'

export function useListHook<T>(
  buildParams: (state: HomeTabState) => Record<string, any>,
  fetcher: (params: Record<string, any>) => Promise<{ items: T[] } & ({ total: number } | { nextCursor: string | null })>,
) {
  const [list, setList] = useState({ items: [] as T[], hasMore: false, listVersion: 0 })
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [failedPage, setFailedPage] = useState<number>()
  const appliedQuery = useRef<{ page: number; params: Record<string, any>; list: typeof list; nextCursor?: string | null }>()
  const pending = useRef<{ key: string; promise: Promise<void> }>()

  const fetchPage = useCallback((page: number, params: Record<string, any>, cursor?: string | null) => {
    const request = { page, ...params, ...(cursor && { cursor }) }
    const key = JSON.stringify(request)
    if (pending.current?.key === key) return pending.current.promise

    setLoading(true)
    setFailedPage(undefined)
    const promise: Promise<void> = Promise.resolve().then(async () => {
      try {
        const res = await fetcher(request)
        if (pending.current?.promise !== promise) return pending.current?.promise
        const previous = appliedQuery.current?.list
        const items = page === 1 ? res.items : [...(previous?.items ?? []), ...res.items]
        const next = {
          items,
          hasMore: 'total' in res ? items.length < res.total : !!res.nextCursor,
          listVersion: (previous?.listVersion ?? 0) + Number(page === 1),
        }
        appliedQuery.current = { page, params, list: next, nextCursor: 'nextCursor' in res ? res.nextCursor : undefined }
        setList(next)
      } catch {
        if (pending.current?.promise !== promise) return pending.current?.promise
        setFailedPage(page)
      } finally {
        if (pending.current?.promise === promise) {
          pending.current = undefined
          setLoading(false)
          setRefreshing(false)
        }
      }
    })
    pending.current = { key, promise }
    return promise
  }, [fetcher])

  const load = useCallback((state: HomeTabState) => fetchPage(1, buildParams(state)), [buildParams, fetchPage])

  const loadMore = useCallback(() => {
    const query = appliedQuery.current
    if (!query || pending.current || failedPage === 1 || !query.list.hasMore) return
    return fetchPage(query.page + 1, query.params, query.nextCursor)
  }, [failedPage, fetchPage])

  const refresh = useCallback((state: HomeTabState) => {
    setRefreshing(true)
    return load(state)
  }, [load])

  return { ...list, loading, refreshing, failedPage, load, loadMore, refresh }
}
