/**
 * The pause switch. While ORCA's server is switched off, every address (the app and /status) shows the paused page
 * instead of trying to reach the server and failing.
 *
 * To bring ORCA back: start the server, set PAUSED_SINCE to null, and ship the frontend.
 * Local development can still run the full app with VITE_ORCA_PAUSED=0.
 */
export const PAUSED_SINCE: string | null = '2026-12-06'

/** The day ORCA was paused (YYYY-MM-DD), or null when it runs. A build flag of "0" runs the app regardless. */
export function pausedSince(since: string | null, flag: string | undefined): string | null {
  if (flag === '0') return null
  return since && /^\d{4}-\d{2}-\d{2}$/.test(since) ? since : null
}

export const PAUSED: string | null = pausedSince(PAUSED_SINCE, import.meta.env?.VITE_ORCA_PAUSED as string | undefined)
