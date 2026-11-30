import './StatusSignal.css'

type State = 'up' | 'degraded' | 'down' | 'not_set_up' | 'unknown'
type Part = { key: string; name: string; state: State; summary: string }

type Props = {
  parts: readonly Part[]
  /** At the start of the track: a count such as "3/5", or a word such as "off", with a short unit under it. */
  count: string
  unit: string
}

const W = 600
const GAP = 12

const y = (x: number) => 20 + 13 * Math.sin((x / W) * Math.PI * 3 - 0.6)

function stretch(from: number, to: number): string {
  const pts: string[] = []
  for (let x = from; x < to; x += 4) pts.push(`${x.toFixed(1)},${y(x).toFixed(1)}`)
  pts.push(`${to.toFixed(1)},${y(to).toFixed(1)}`)
  return pts.join(' ')
}

/**
 * The one place on the status page where colour summarises health (playbook UI-170; the owner chose the ground track,
 * 2026-11-30): the wavy line a satellite traces over the map, one stretch of it per part, with the count at its start.
 * Green working, amber working only in part, red not working, dashed grey not set up or not read yet. Every row below
 * stays grey. Hidden from screen readers (the headline and its count say the same in words); hovering a stretch names
 * its part.
 */
export function StatusSignal({ parts, count, unit }: Props) {
  const each = W / Math.max(1, parts.length)
  return (
    <div className="status-signal" aria-hidden="true">
      <span className="status-signal__count">{count}<span className="status-signal__unit">{unit}</span></span>
      <svg className="status-signal__track" viewBox={`0 0 ${W} 40`} preserveAspectRatio="none" focusable="false">
        {parts.map((p, i) => (
          <polyline key={p.key} className={`status-signal__stretch status-signal__stretch--${p.state}`}
            points={stretch(i * each + (i === 0 ? 0 : GAP / 2), (i + 1) * each - (i === parts.length - 1 ? 0 : GAP / 2))}>
            <title>{`${p.name}: ${p.summary.toLowerCase()}`}</title>
          </polyline>
        ))}
      </svg>
    </div>
  )
}
