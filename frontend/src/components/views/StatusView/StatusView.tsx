import type { Theme } from '@/lib/theme'
import { allRows, checkedLine, groupRows, headline, refreshWaitLine, rowFact, signalCount } from '@/lib/status'
import type { Reach } from '@/lib/status'
import { Button } from '../../atoms/Button/Button'
import { Icon } from '../../atoms/Icon/Icon'
import { Spinner } from '../../atoms/Spinner/Spinner'
import { StateMark } from '../../atoms/StateMark/StateMark'
import { Brand } from '../../molecules/Brand/Brand'
import { StatusRow } from '../../molecules/StatusRow/StatusRow'
import { StatusSignal } from '../../molecules/StatusSignal/StatusSignal'
import { ThemeToggle } from '../../molecules/ThemeToggle/ThemeToggle'
import { StatusGroup } from '../../organisms/StatusGroup/StatusGroup'
import './StatusView.css'

type Props = {
  reach: Reach
  /** When the page last asked the server (ISO), shown when nothing came back. */
  triedAt: string | null
  busy: boolean
  /** Seconds before Refresh may run again; 0 when it can. */
  waitSeconds: number
  onRefresh: () => void
  theme: Theme
  onToggleTheme: () => void
}

/**
 * The public status page (/status, no sign-in): one sentence that answers "is ORCA working?", then every part of it
 * grouped by what needs attention, each with a fact behind its state. A ground track under the answer is the only place
 * colour summarises health; the rows stay grey. The bar repeats the app's three shapes: logo
 * capsule on the left, a tab hanging from the top, the theme switch on the right.
 */
export function StatusView({ reach, triedAt, busy, waitSeconds, onRefresh, theme, onToggleTheme }: Props) {
  const head = headline(reach)
  const rows = allRows(reach)
  const groups = groupRows(rows)
  const sig = signalCount(reach)
  const data = reach.kind === 'ok' ? reach.data : null
  const wait = refreshWaitLine(waitSeconds)
  const mark = head.tone === 'bad' ? 'down' : head.tone === 'warn' ? 'degraded' : null

  return (
    <div className="status-view">
      <header className="status-view__bar">
        <div className="status-view__left"><Brand /></div>
        <h1 className="status-view__tab">System status</h1>
        <div className="status-view__right">
          <a className="status-view__open" href="/">Open ORCA</a>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </header>

      <main className="status-view__main" id="main-content">
        <section className="status-view__answer">
          {/* Only the answer is announced; the Refresh countdown sits outside, or it would be read out every second. */}
          <div className="status-view__answer-text" aria-live="polite" aria-busy={busy}>
            <p className="status-view__title">
              {reach.kind === 'checking' ? <Spinner size={16} label="Checking" /> : mark ? <StateMark state={mark} /> : null}
              {head.title}
            </p>
            <p className="status-view__detail">{head.detail}</p>
            <p className="status-view__checked">{checkedLine(data, reach.kind === 'checking' ? null : triedAt)}</p>
          </div>
          <div className="status-view__refresh">
            <Button size="sm" onClick={onRefresh} disabled={busy || waitSeconds > 0}>
              <Icon name="refresh" size={14} /> {busy ? 'Checking' : 'Refresh'}
            </Button>
            {wait ? <span className="status-view__wait">{wait}</span> : null}
          </div>
          <div className="status-view__signal"><StatusSignal parts={rows} count={sig.count} unit={sig.unit} /></div>
        </section>

        {groups.map((g) => (
          <StatusGroup key={g.key} title={g.title} count={g.rows.length}>
            {g.rows.map((r) => (
              <StatusRow key={r.key} name={r.name} purpose={r.purpose} state={r.state} summary={r.summary} fact={rowFact(r)} />
            ))}
          </StatusGroup>
        ))}

        <p className="status-view__note">
          Each row says whether that part of ORCA can do its job right now, not how accurate its results are. A part that
          is not working affects only the features that use it; the rest keep working. ORCA is a learning and research
          tool, not for decisions about real spacecraft.
        </p>
      </main>
    </div>
  )
}
