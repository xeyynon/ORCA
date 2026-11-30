import './StateMark.css'

export type MarkedState = 'down' | 'degraded' | 'not_set_up' | 'unknown'

type Props = { state: MarkedState }

/**
 * A shape for a state that is not normal, always next to its word (so it is aria-hidden): a warning triangle when a
 * part is not working, a half-filled circle when it works only in part, an empty ring when it is not set up, a dashed
 * ring when there is no reading yet. Shapes differ as well as colours, so the states still read in greyscale.
 * The normal state gets no mark at all.
 */
export function StateMark({ state }: Props) {
  return (
    <svg className={`state-mark state-mark--${state}`} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      {state === 'down' ? (
        <>
          <path d="M8 1.75 15 14.25H1L8 1.75Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 6.25v3.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8" cy="12" r="0.9" fill="currentColor" />
        </>
      ) : state === 'degraded' ? (
        <>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5Z" fill="currentColor" />
        </>
      ) : (
        <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5"
          strokeDasharray={state === 'unknown' ? '2.6 2.3' : undefined} />
      )}
    </svg>
  )
}
