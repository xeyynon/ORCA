import type { ConjunctionEvent, FetchOutcome } from '@/api/types'
import { integer } from './format'
import type { HookRun } from './homeHook'
import { riskRank } from './risk'
import { STALE_MEDIAN_DAYS } from './staleness'
import { formatDayRange, parseUtc } from './time'

/**
 * The home page's command-centre figures. Pure, so every label can be tested:
 * the rule is that a figure from a run always says which run (the stored example, or your search), and that none is
 * ever presented as live monitoring.
 */

/** Which run a figure comes from, in words for a label, with its article ("the stored example run"). */
export function runName(run: Pick<HookRun, 'saved'>): string {
  return run.saved ? 'the sample run' : 'your latest search'
}

export type KpiId = 'pairs' | 'high' | 'critical'

export interface HomeKpi {
  id: KpiId
  label: string
  /** The figure; null while it loads. */
  value: string | null
  /** The words under the figure: what it counts, and from which run. */
  context: string
  /** A risk figure above zero carries its tier's ink on the number (status on the figure, never a fill): it is the one
      the eye should land on. Zero stays neutral. */
  tone?: 'high' | 'critical'
}

/**
 * The three headline figures (the object count was a fourth; the headline above already says it in large type, so it
 * was dropped: declutter plan 2026-11-15). The first counts pairs that came within the report distance, never collisions;
 * it is labelled "Close approaches", the one name Home uses for that idea (audit 2026-11-18, P2 #23). The risk tiers keep
 * the run's name attached.
 */
export function homeKpis(run: HookRun | null): HomeKpi[] {
  const where = run ? runName(run) : null
  return [
    {
      id: 'pairs',
      label: 'Close approaches',
      value: run ? integer(run.totalEvents) : null,
      context: run ? `Pairs that came within ${run.reportKm} km in ${where}` : 'Pairs closer than the report distance',
    },
    { id: 'high', label: 'High-risk approaches', value: run ? integer(run.highRisk) : null, context: where ? `Marked high risk in ${where}` : 'Flagged during screening', tone: run && run.highRisk > 0 ? 'high' : undefined },
    { id: 'critical', label: 'Critical approaches', value: run ? integer(run.critical) : null, context: where ? `Found in ${where}` : 'Flagged during screening', tone: run && run.critical > 0 ? 'critical' : undefined },
  ]
}

/** The rows for the home preview: worst risk first, then the higher Pc, then the sooner closest approach. */
export function previewEvents(events: readonly ConjunctionEvent[], n = 5): ConjunctionEvent[] {
  return [...events]
    .sort((a, b) => riskRank(a.risk_level) - riskRank(b.risk_level)
      || b.probability_of_collision - a.probability_of_collision
      || Date.parse(a.tca) - Date.parse(b.tca))
    .slice(0, n)
}

export interface Freshness {
  tone: 'ok' | 'warn'
  word: string
  /** One sentence on what the age means for the figures. */
  explain: string
}

/** How far to trust positions, from the median element-set age. Never calls old data real-time. */
export function freshness(medianAgeDays: number): Freshness {
  // One figure: the median as it is shown beside this sentence (days(): one decimal), so "1.4 d" is not followed by
  // "no more than 2 days" for the same fact (audit 2026-11-18, P3). Half the sets are at most the median, half at least.
  const median = `${medianAgeDays.toFixed(1)} days`
  if (medianAgeDays <= STALE_MEDIAN_DAYS) {
    // A TLE's age counts from its epoch (the moment its numbers describe), not from when the object was observed.
    return { tone: 'ok', word: 'Fresh', explain: `Half of these data sets are ${median} old or less, counted from each one’s epoch (the moment it describes).` }
  }
  return {
    tone: 'warn',
    word: 'Rough guide only',
    explain: `Half of the data sets are ${median} old or more. Positions become less accurate as the data gets older, so treat the close approaches as a rough guide and not for operational use.`,
  }
}

/** The last CelesTrak fetch in words, with a tone. Null outcome: none recorded yet. */
export function fetchSummary(f: FetchOutcome | null | undefined): { tone: 'ok' | 'warn' | 'bad'; text: string } {
  if (!f) return { tone: 'warn', text: 'No download recorded yet' }
  switch (f.status) {
    case 'ok': return { tone: 'ok', text: 'Successful' }
    case 'empty': return { tone: 'warn', text: 'Came back empty' }
    case 'rate_limited': return { tone: 'warn', text: 'Refused by CelesTrak for too many requests' }
    case 'not_found': return { tone: 'bad', text: 'Refused because CelesTrak couldn’t find the source' }
    // 5xx: CelesTrak itself was overloaded or down (its policy: wait at least 15 minutes), not ORCA failing
    case 'http_error': return f.http_status && f.http_status >= 500
      ? { tone: 'warn', text: `CelesTrak was busy or down (HTTP ${f.http_status})` }
      : { tone: 'bad', text: `Failed${f.http_status ? ` (HTTP ${f.http_status})` : ''}` }
    case 'network_error': return { tone: 'bad', text: 'Failed because of a network problem' }
    default: return { tone: 'warn', text: f.detail }
  }
}

/**
 * When a run's approaches happen, in words, and whether that is over: "Closest approaches from 6 to 7 Nov 2026 in the
 * stored example run. That window ended 8 days ago." A past window must never read as upcoming (audit 2026-11-15, P0 #2).
 */
export function runWindowLine(run: Pick<HookRun, 'saved' | 'windowStart'>, windowEnd: string, now: Date): string {
  const range = formatDayRange(run.windowStart, windowEnd)
  const base = `Closest approaches during ${run.saved ? 'the sample run' : 'your latest search'} ${range.includes(' to ') ? 'from' : 'on'} ${range}`
  const endMs = parseUtc(windowEnd).getTime()
  if (Number.isNaN(endMs) || endMs > now.getTime()) return `${base}.`
  const days = Math.floor((now.getTime() - endMs) / 86_400_000)
  return `${base} (that window ended ${days >= 2 ? `${days} days ago` : days === 1 ? 'a day ago' : 'today'}).`
}

/** True when a closest approach is already in the past at `now`. */
export function isPast(tcaIso: string, now: Date): boolean {
  return parseUtc(tcaIso).getTime() < now.getTime()
}
