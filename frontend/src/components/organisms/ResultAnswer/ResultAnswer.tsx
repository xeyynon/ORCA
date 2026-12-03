import type { ResultAnswer as Answer } from '@/lib/conjunctionSummary'
import { signalFor } from '@/lib/signal'
import { SignalMark } from '../../atoms/SignalMark/SignalMark'
import './ResultAnswer.css'

type Props = { answer: Answer; context: string }

const TONE = { alert: 'critical', watch: 'high', calm: 'low' } as const
// calm (low) has no mark: a quiet result is a plain sentence

/**
 * The single hero of the results: what needs attention, in a sentence, before any chart or table. Critical and high
 * add their shape (lib/signal.ts) to the words; a calm result is words only. `context` is the run's own facts (horizon, objects, when it ran).
 */
export function ResultAnswer({ answer, context }: Props) {
  return (
    <section className="result-answer" aria-label="Result summary">
      <h2 className="result-answer__headline">{(() => { const k = signalFor(TONE[answer.tone]); return k ? <SignalMark kind={k} size={18} /> : null })()} {answer.headline}</h2>
      <p className="result-answer__detail">{answer.detail}</p>
      <p className="result-answer__context">{context}</p>
    </section>
  )
}
