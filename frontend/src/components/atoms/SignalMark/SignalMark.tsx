import type { SignalKind } from '@/lib/signal'
import './SignalMark.css'

type Props = { kind: SignalKind; size?: number }

/**
 * The shape beside a word when something needs attention (lib/signal.ts says which). Always next to its word, so it is
 * hidden from screen readers. Shapes differ as well as colours, so the states still read in greyscale and in print.
 */
export function SignalMark({ kind, size = 14 }: Props) {
  return (
    <svg className={`signal-mark signal-mark--${kind}`} viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      {kind === 'warning' ? (
        <>
          <path d="M8 1.8 15 14.2H1Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M8 6.2v3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="12" r=".95" fill="currentColor" />
        </>
      ) : kind === 'critical' ? (
        // One path, the "!" cut as holes (evenodd), so it shows whatever surface the mark sits on.
        <path fillRule="evenodd" fill="currentColor"
          d="M8 1.4 15.3 14.5H.7Z M7.2 6.2h1.6v3.8H7.2Z M8 11a1 1 0 1 1 0 2a1 1 0 0 1 0-2Z" />
      ) : kind === 'caution' ? (
        <>
          <path d="M8 1.6 14.4 8 8 14.4 1.6 8Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 5.2v3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="10.8" r=".9" fill="currentColor" />
        </>
      ) : kind === 'high' ? (
        <path d="M8 1.2 14.8 8 8 14.8 1.2 8Z" fill="currentColor" />
      ) : kind === 'ageing' ? (
        <>
          <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 4.6V8l2.4 1.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.8" />
          <path className="signal-mark__arc" d="M8 2a6 6 0 0 1 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}
