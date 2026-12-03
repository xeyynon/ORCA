import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { signalFor } from '@/lib/signal'
import type { SignalKind, Tone } from '@/lib/signal'
import { SignalMark } from '../SignalMark/SignalMark'
import './Badge.css'

export type BadgeTone = Tone

type Props = {
  tone?: BadgeTone
  /** A different shape than the tone's own, such as the clock for old data; null for none. */
  mark?: SignalKind | null
  title?: string
  children: ReactNode
}

/**
 * A status said as a word, no box and no tinted fill (playbook UI-13). A normal state is just the word; something that needs
 * attention adds its shape (lib/signal.ts) in the status ink. Meaning is in the words, never the colour alone.
 */
export function Badge({ tone = 'neutral', mark, title, children }: Props) {
  const kind = mark !== undefined ? mark : signalFor(tone)
  return (
    <span className={cx('badge', `badge--${tone}`)} title={title}>
      {kind ? <SignalMark kind={kind} size={12} /> : null}
      {children}
    </span>
  )
}
