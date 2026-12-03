import { integer } from '@/lib/format'
import { Mono } from '../../atoms/Mono/Mono'
import { Swatch } from '../../atoms/Swatch/Swatch'
import './BarList.css'

export interface BarItem {
  label: string
  value: number
  color: string
  /** Printed after the count, e.g. "95%". */
  share?: string
  /** The label in full, for the tooltip and screen readers ("Low Earth orbit" for LEO). */
  title?: string
}
type Props = {
  items: readonly BarItem[]
  ariaLabel: string
  /**
   * A colour key beside each label. Only when the colour names a category the reader meets elsewhere (orbit regime on
   * the globe). Pass false when the colour says nothing the label does not: a key that looks the same on every row
   * reports nothing (playbook UI-152). Also left out on its own when every row has the same colour.
   */
  keys?: boolean
}

/** Labelled horizontal bars. Values are printed (never inferred from length), so colour and length are secondary. */
export function BarList({ items, ariaLabel, keys = true }: Props) {
  const max = Math.max(1, ...items.map((i) => i.value))
  const showKeys = keys && new Set(items.map((i) => i.color)).size > 1
  return (
    <ul className="bar-list" aria-label={ariaLabel}>
      {items.map((it) => (
        <li key={it.label} className="bar-list__row" title={it.title}>
          <span className="bar-list__label">{showKeys ? <><Swatch color={it.color} /> </> : null}{it.label}</span>
          <span className="bar-list__track"><span className="bar-list__fill" style={{ width: `${(it.value / max) * 100}%`, background: it.color }} /></span>
          <span className="bar-list__value"><Mono>{integer(it.value)}</Mono>{it.share ? <Mono muted> {it.share}</Mono> : null}</span>
        </li>
      ))}
    </ul>
  )
}
