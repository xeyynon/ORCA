/**
 * Which mark a state gets ("Caution and warning", owner's choice 2026-12-03). A normal state gets none: the word says it,
 * grey (playbook UI-155). Something wrong gets a shape AND its word, so it never rests on colour (UI-153, WCAG 1.4.1):
 *   warning  red outline triangle   the thing is not working (act)
 *   caution  amber outline diamond  it works, but look (watch)
 *   ageing   amber clock            caution that is about time: old orbit data
 *   running  turning ring           something is in progress right now
 *   critical red filled triangle    risk tier CRITICAL (NASA CARA red: remediation pursued)
 *   high     amber filled diamond   risk tier HIGH (inside CARA yellow: monitored)
 * Medium, low and negligible risk, ok, accent and neutral carry no mark.
 */
export type SignalKind = 'warning' | 'caution' | 'ageing' | 'running' | 'critical' | 'high'

export type Tone =
  | 'neutral' | 'accent' | 'ok' | 'warn' | 'bad' | 'busy'
  | 'critical' | 'high' | 'medium' | 'low' | 'negligible'

export function signalFor(tone: Tone | undefined): SignalKind | null {
  switch (tone) {
    case 'bad': return 'warning'
    case 'warn': return 'caution'
    case 'busy': return 'running'
    case 'critical': return 'critical'
    case 'high': return 'high'
    default: return null
  }
}
