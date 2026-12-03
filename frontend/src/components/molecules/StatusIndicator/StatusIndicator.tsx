import { signalFor } from '@/lib/signal'
import type { SignalKind } from '@/lib/signal'
import { SignalMark } from '../../atoms/SignalMark/SignalMark'
import type { BadgeTone } from '../../atoms/Badge/Badge'
import './StatusIndicator.css'

type Props = { tone: BadgeTone; label: string; mark?: SignalKind | null }

/** A state in plain words, with its shape only when something needs attention (lib/signal.ts). */
export function StatusIndicator({ tone, label, mark }: Props) {
  const kind = mark !== undefined ? mark : signalFor(tone)
  return (
    <span className="status-indicator">
      {kind ? <SignalMark kind={kind} /> : null}
      <span>{label}</span>
    </span>
  )
}
