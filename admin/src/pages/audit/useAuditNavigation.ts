import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// A late review or list response must not navigate away from a newer screen.
export function useAuditNavigation() {
  const { key } = useLocation()
  const activeKey = useRef<string | null>(null)
  useLayoutEffect(() => {
    activeKey.current = key
    return () => { activeKey.current = null }
  }, [key])

  return (navigate: () => void) => {
    if (activeKey.current !== key) return
    activeKey.current = null
    navigate()
  }
}
