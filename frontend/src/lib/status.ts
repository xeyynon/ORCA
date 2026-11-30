/**
 * The public status page's logic, pure so every sentence can be tested: the server row (measured from this browser),
 * the grouping, the headline and the timing lines. The server sends one row per part of ORCA in fixed words
 * (status_checks.py); this file adds nothing it cannot back.
 */
import { plural } from './format'
import { parseUtc } from './time'

export type CheckState = 'up' | 'degraded' | 'down' | 'not_set_up' | 'unknown'

export interface StatusRow {
  key: string
  name: string
  /** What this part is for, in one line. */
  purpose: string
  state: CheckState
  /** The state in words chosen by the server ("Working", "Getting old", "Could not reach CelesTrak"). */
  summary: string
  /** A supporting figure ("15,977 objects", "Median 0.3 days old"), or null. */
  fact: string | null
  /** An ISO UTC moment the row refers to (the last CelesTrak update), or null. */
  at: string | null
}

export interface StatusResponse {
  checked_at: string
  recheck_seconds: number
  refresh_wait_seconds: number
  rows: StatusRow[]
}

/** What the browser got back from /api/status. `old` = the server answered but has no status endpoint yet (404). */
export type Reach =
  | { kind: 'checking' }
  | { kind: 'ok'; data: StatusResponse; latencyMs: number }
  | { kind: 'old'; latencyMs: number }
  | { kind: 'unreachable' }

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral'

const SERVER = { key: 'server', name: 'ORCA server', purpose: 'Answers every request the app makes', at: null }

/** The server row, measured here: the only honest response time is this browser's round trip. */
export function serverRow(reach: Reach): StatusRow {
  switch (reach.kind) {
    case 'checking': return { ...SERVER, state: 'unknown', summary: 'Checking', fact: null }
    case 'unreachable': return { ...SERVER, state: 'down', summary: 'Not answering', fact: 'Nothing else could be checked' }
    case 'old':
    case 'ok': return { ...SERVER, state: 'up', summary: 'Answering', fact: `${reach.latencyMs} ms from your browser` }
  }
}

/** Every row the page shows: the server first, then whatever the server reported. */
export function allRows(reach: Reach): StatusRow[] {
  return [serverRow(reach), ...(reach.kind === 'ok' ? reach.data.rows : [])]
}

export interface StatusGroup { key: 'attention' | 'working' | 'not_set_up' | 'unknown'; title: string; rows: StatusRow[] }

const ORDER: Record<CheckState, number> = { down: 0, degraded: 1, up: 2, not_set_up: 3, unknown: 4 }

/** Rows grouped by what the reader should do about them, problems first; empty groups are left out. */
export function groupRows(rows: readonly StatusRow[]): StatusGroup[] {
  const sorted = [...rows].sort((a, b) => ORDER[a.state] - ORDER[b.state])
  const groups: StatusGroup[] = [
    { key: 'attention', title: 'Needs attention', rows: sorted.filter((r) => r.state === 'down' || r.state === 'degraded') },
    { key: 'working', title: 'Working', rows: sorted.filter((r) => r.state === 'up') },
    { key: 'not_set_up', title: 'Not set up', rows: sorted.filter((r) => r.state === 'not_set_up') },
    { key: 'unknown', title: 'No reading yet', rows: sorted.filter((r) => r.state === 'unknown') },
  ]
  return groups.filter((g) => g.rows.length > 0)
}

export interface Tally { up: number; counted: number }

/**
 * Parts working out of parts this server runs and has read. Parts not set up, and parts with no reading yet, are left
 * out. The headline's "3 of 5 parts working" and the ground track's "3/5" both come from here, so they cannot differ.
 */
export function tally(rows: readonly StatusRow[]): Tally {
  const counted = rows.filter((r) => r.state !== 'not_set_up' && r.state !== 'unknown')
  return { up: counted.filter((r) => r.state === 'up').length, counted: counted.length }
}

/**
 * What the ground track shows at its start. A count only when the server answered; "off" when it did not (a "0/1" there
 * read as a score, not as a server that is down); nothing to count while the first check runs.
 */
export function signalCount(reach: Reach): { count: string; unit: string } {
  if (reach.kind === 'checking') return { count: '…', unit: 'checking' }
  if (reach.kind === 'unreachable') return { count: 'off', unit: 'server' }
  const t = tally(allRows(reach))
  return { count: `${t.up}/${t.counted}`, unit: 'up' }
}

export interface Headline { tone: Tone; title: string; detail: string }

/** The answer at the top of the page, in one sentence and one line of support. */
export function headline(reach: Reach): Headline {
  if (reach.kind === 'checking') return { tone: 'neutral', title: 'Checking ORCA', detail: 'Asking the server how each part is doing.' }
  if (reach.kind === 'unreachable') {
    return { tone: 'bad', title: "ORCA's server is not answering", detail: 'This page loaded, but nothing behind it could be checked. Try again in a minute.' }
  }
  if (reach.kind === 'old') {
    return { tone: 'neutral', title: "ORCA's server is answering", detail: 'This copy of the server does not report its other parts yet.' }
  }
  const rows = allRows(reach)
  const down = rows.filter((r) => r.state === 'down')
  const degraded = rows.filter((r) => r.state === 'degraded')
  const t = tally(rows)
  const tallyText = `${t.up} of ${plural(t.counted, 'part')} working`
  if (down.length === 1) return { tone: 'bad', title: `${down[0].name}: ${down[0].summary.toLowerCase()}`, detail: tallyText }
  if (down.length > 1) return { tone: 'bad', title: `${down.length} parts of ORCA are not working`, detail: tallyText }
  if (degraded.length === 1) {
    return { tone: 'warn', title: `${degraded[0].name}: ${degraded[0].summary.toLowerCase()}`, detail: `ORCA still works. ${tallyText}.` }
  }
  if (degraded.length > 1) return { tone: 'warn', title: `${degraded.length} parts of ORCA need a look`, detail: `ORCA still works. ${tallyText}.` }
  const off = rows.filter((r) => r.state === 'not_set_up')
  const optional = off.length === 0 ? '' : ` ${off.map((r) => r.name).join(', ')} ${off.length === 1 ? 'is' : 'are'} not set up.`
  return { tone: 'ok', title: 'All parts of ORCA are working', detail: `${tallyText}.${optional}` }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "14:28 UTC, 30 Nov 2026"; "an unknown time" when the value cannot be read. */
export function clockAndDay(iso: string | null): string {
  if (!iso) return 'an unknown time'
  const d = parseUtc(iso)
  if (Number.isNaN(d.getTime())) return 'an unknown time'
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** The line under a row's state: its own figure, when it happened ("Tried" for a failure), or both as sentences. */
export function rowFact(r: StatusRow): string | null {
  const when = r.at ? `${r.state === 'up' ? 'At' : 'Tried at'} ${clockAndDay(r.at)}` : null
  if (r.fact && when) return `${when}. ${r.fact}.`
  return r.fact ?? when
}

/**
 * "Checked 14:28 UTC, 30 Nov 2026. Checked again every 5 minutes." When nothing came back, when it was last tried
 * (`triedAt`, ISO), so the reader knows the page is not stale.
 */
export function checkedLine(data: StatusResponse | null, triedAt: string | null = null): string {
  if (!data) return triedAt ? `Tried at ${clockAndDay(triedAt)}. Trying again every 5 minutes.` : 'Not checked yet.'
  const every = Math.max(1, Math.round(data.recheck_seconds / 60))
  return `Checked ${clockAndDay(data.checked_at)}. Checked again every ${plural(every, 'minute')}.`
}

/** Why Refresh is resting, or null when it can run. */
export function refreshWaitLine(seconds: number): string | null {
  return seconds > 0 ? `You can refresh again in ${plural(seconds, 'second')}.` : null
}
