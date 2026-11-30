import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/api/client'
import { getStatus } from '@/api/endpoints'
import type { Reach } from '@/lib/status'

/** Before the server has said how often it re-checks. */
const DEFAULT_RECHECK_S = 300

/**
 * Load /api/status, again whenever the server's cache would have moved on (only while the tab is visible), and on
 * Refresh. A 404 means the server answered but is older than the status endpoint; anything else that fails means it
 * could not be reached, which is a different answer from "a part is down".
 */
export function useStatus() {
  const [reach, setReach] = useState<Reach>({ kind: 'checking' })
  const [busy, setBusy] = useState(false)
  const [triedAt, setTriedAt] = useState<string | null>(null)
  const [waitUntil, setWaitUntil] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const recheckRef = useRef(DEFAULT_RECHECK_S)
  const ctlRef = useRef<AbortController | null>(null)

  const load = useCallback((refresh: boolean) => {
    ctlRef.current?.abort()
    const ctl = new AbortController()
    ctlRef.current = ctl
    setBusy(true)
    const t0 = performance.now()
    setTriedAt(new Date().toISOString())
    getStatus(refresh, { signal: ctl.signal }).then(
      (data) => {
        if (ctl.signal.aborted) return
        recheckRef.current = data.recheck_seconds || DEFAULT_RECHECK_S
        const at = Date.now()
        setNow(at)
        setWaitUntil(at + data.refresh_wait_seconds * 1000)
        setReach({ kind: 'ok', data, latencyMs: Math.round(performance.now() - t0) })
        setBusy(false)
      },
      (e: unknown) => {
        if (ctl.signal.aborted) return
        const latencyMs = Math.round(performance.now() - t0)
        setReach(e instanceof ApiError && e.status === 404 ? { kind: 'old', latencyMs } : { kind: 'unreachable' })
        setBusy(false)
      },
    )
  }, [])

  useEffect(() => {
    load(false)
    let timer = 0
    const schedule = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { if (document.visibilityState === 'visible') load(false); schedule() }, recheckRef.current * 1000)
    }
    const onVisible = () => { if (document.visibilityState === 'visible') { load(false); schedule() } }
    schedule()
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); ctlRef.current?.abort() }
  }, [load])

  // Tick once a second only while Refresh is resting, so its countdown stays true.
  useEffect(() => {
    if (waitUntil <= Date.now()) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [waitUntil, now])

  const waitSeconds = Math.max(0, Math.ceil((waitUntil - now) / 1000))
  const refresh = useCallback(() => load(true), [load])
  return { reach, busy, waitSeconds, refresh, triedAt }
}
