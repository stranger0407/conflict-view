import { useCallback, useEffect, useRef, useState } from 'react'
import { catalogSchema, snapshotSchema, type Snapshot } from './model'

declare const __CATALOG__: unknown
const fallback = catalogSchema.parse(__CATALOG__)

export function useMonitor() {
  const [data, setData] = useState<Snapshot>()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(true)
  const request = useRef<AbortController | null>(null)
  const refresh = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch('/api/v1/snapshot', { signal: controller.signal, cache: 'no-cache' })
      if (!response.ok) throw Error('Snapshot unavailable')
      const next = snapshotSchema.parse(await response.json())
      if (controller === request.current) {
        setData(next)
        setFailed(false)
      }
    } catch {
      if (controller === request.current) setFailed(true)
    } finally {
      window.clearTimeout(timeout)
      if (controller === request.current) setBusy(false)
    }
  }, [])

  const delay = failed ? 30000 : !data?.checkedAt && data?.feedsTotal !== 0 ? 5000 : 300000
  useEffect(() => {
    void refresh()
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [refresh])
  useEffect(() => {
    const reload = () => {
      if (!document.hidden) void refresh()
    }
    const timer = window.setInterval(reload, delay)
    document.addEventListener('visibilitychange', reload)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [delay, refresh])

  return {
    catalog: data?.catalog ?? fallback,
    reports: data?.reports ?? [],
    data,
    busy,
    failed,
    refresh,
  }
}
