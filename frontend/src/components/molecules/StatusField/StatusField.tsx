import { signalFor } from '@/lib/signal'
import type { SignalKind } from '@/lib/signal'
import { SignalMark } from '../../atoms/SignalMark/SignalMark'
import type { BadgeTone } from '../../atoms/Badge/Badge'
import { Label } from '../../atoms/Label/Label'
import { Mono } from '../../atoms/Mono/Mono'
import { NO_DATA } from '@/lib/time'
import './StatusField.css'

type Props = {
  label: string
  value: string | null
  tone?: BadgeTone
  /** A different shape than the tone's own (the clock for old data). */
  mark?: SignalKind | null
  title?: string
  /** Show only the label (a normal state that needs no words, such as the API being online). The value stays available to
   *  screen readers and as a tooltip. */
  labelOnly?: boolean
}

/** One labelled reading in the status bar. The label is always visible; a missing value is an em dash. */
export function StatusField({ label, value, tone, mark, title, labelOnly = false }: Props) {
  const hidden = labelOnly && value !== null
  const kind = mark !== undefined ? mark : signalFor(tone)
  return (
    <span className="status-field" title={title ?? (hidden ? `${label}: ${value}` : undefined)}>
      <Label inline>{label}</Label>
      {kind ? <SignalMark kind={kind} size={12} /> : null}
      {hidden ? (
        <span className="status-field__sr">{value}</span>
      ) : (
        <span className={value ? 'status-field__value' : 'status-field__value status-field__value--missing'}>
          <Mono>{value ?? NO_DATA}</Mono>
        </span>
      )}
    </span>
  )
}
