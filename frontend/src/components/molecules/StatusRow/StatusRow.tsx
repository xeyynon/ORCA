import { StateMark } from '../../atoms/StateMark/StateMark'
import './StatusRow.css'

type Props = {
  name: string
  purpose: string
  state: 'up' | 'degraded' | 'down' | 'not_set_up' | 'unknown'
  /** The state in words ("Working", "Getting old"). */
  summary: string
  /** A supporting figure or moment, already written out; null for none. */
  fact: string | null
}

/**
 * One part of ORCA: what it is and what it is for on the left; its state and a supporting fact on the right. A working
 * part is a plain word with no colour or mark, so the parts that need attention are the only ones that stand out.
 */
export function StatusRow({ name, purpose, state, summary, fact }: Props) {
  const normal = state === 'up'
  return (
    <li className="status-row">
      <div className="status-row__what">
        <span className="status-row__name">{name}</span>
        {purpose ? <span className="status-row__purpose">{purpose}</span> : null}
      </div>
      <div className="status-row__state">
        <span className={normal ? 'status-row__summary' : `status-row__summary status-row__summary--${state}`}>
          {normal ? null : <StateMark state={state} />}
          {summary}
        </span>
        {fact ? <span className="status-row__fact">{fact}</span> : null}
      </div>
    </li>
  )
}
