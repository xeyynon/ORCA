import type { StaleNotice } from '@/lib/staleness'
import { Button } from '../../atoms/Button/Button'
import { Icon } from '../../atoms/Icon/Icon'
import { IconButton } from '../../atoms/IconButton/IconButton'
import { SignalMark } from '../../atoms/SignalMark/SignalMark'
import './StaleDataBanner.css'

type Props = {
  notice: StaleNotice
  onGoData: () => void
  /** Omitted: the notice cannot be closed (it clears itself when the condition ends, e.g. the API answering again). */
  onDismiss?: () => void
  /** The action's words; "Refresh data" for stale data. */
  actionLabel?: string
  /** warn for stale data, bad for an outage. Always with words: never colour alone. */
  tone?: 'warn' | 'bad'
}

/**
 * One notice for the whole catalog, in place of an alarm colour on every row. A flat strip under the header, not a card:
 * its shape (a clock for old data, a warning triangle for an outage) and one sentence, the fix as a plain action, and a way to close it. It offers the fix, not only the warning.
 */
export function StaleDataBanner({ notice, onGoData, onDismiss, actionLabel = 'Refresh data', tone = 'warn' }: Props) {
  return (
    <div className="stale-banner" role="note">
      <p className="stale-banner__text">
        <span className="stale-banner__mark"><SignalMark kind={tone === 'bad' ? 'warning' : 'ageing'} /></span><span className="stale-banner__title">{notice.title}.</span> {notice.body}
      </p>
      <div className="stale-banner__actions">
        <Button size="sm" variant="ghost" onClick={onGoData}>{actionLabel}</Button>
        {onDismiss ? <IconButton label="Hide this until the data is another week older" onClick={onDismiss}><Icon name="close" size={14} /></IconButton> : null}
      </div>
    </div>
  )
}
