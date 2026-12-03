import { Swatch } from '../../atoms/Swatch/Swatch'
import type { SwatchKind } from '../../atoms/Swatch/Swatch'
import { Mono } from '../../atoms/Mono/Mono'
import './LegendItem.css'

type Props = { color: string; label: string; value?: string; kind?: SwatchKind }

/** Chart/globe legend row. The label is always text; colour is never the only identity carrier. */
export function LegendItem({ color, label, value, kind }: Props) {
  return (
    <div className="legend-item">
      <Swatch color={color} kind={kind} />
      <span className="legend-item__label">{label}</span>
      {value !== undefined ? <span className="legend-item__value"><Mono muted>{value}</Mono></span> : null}
    </div>
  )
}
