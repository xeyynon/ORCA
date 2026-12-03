import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { signalFor } from '@/lib/signal'
import { SignalMark } from '../../atoms/SignalMark/SignalMark'
import './Callout.css'

/** info: a plain notice that is not a fault (a normal sign-out), words only. */
type Props = { tone: 'info' | 'warn' | 'bad'; title: string; children: ReactNode }

/**
 * A note that must not be missed, louder than FieldNote but not a coloured box: the same plain surface and border as every
 * other card, with the state carried by the words of the title, plus its shape when something is wrong (lib/signal.ts). No tint, no
 * accent stripe.
 */
export function Callout({ tone, title, children }: Props) {
  return (
    <div className={cx('callout', `callout--${tone}`)} role="note">
      <div className="callout__title">{tone !== 'info' ? <SignalMark kind={signalFor(tone)!} /> : null}{title}</div>
      <div className="callout__body">{children}</div>
    </div>
  )
}
