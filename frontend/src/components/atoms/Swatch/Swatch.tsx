import './Swatch.css'

/** square: a point or area; line / dashed: a line drawn on the globe or chart. */
export type SwatchKind = 'square' | 'line' | 'dashed'

type Props = { color: string; kind?: SwatchKind }

/**
 * Legend key drawn like the mark it names (cartographic rule: a key matches the drawn symbol). The globe draws objects as
 * square points, so object keys are squares; orbits and approach lines get a line sample. `color` is a CSS value,
 * normally a token: "var(--chart-1)".
 */
export function Swatch({ color, kind = 'square' }: Props) {
  if (kind === 'square') return <span className="swatch" style={{ background: color }} aria-hidden="true" />
  return (
    <svg className="swatch swatch--line" viewBox="0 0 20 10" aria-hidden="true" focusable="false">
      <path d="M1 5h18" stroke={color} strokeWidth="2" strokeDasharray={kind === 'dashed' ? '4 3' : undefined} />
    </svg>
  )
}
