import type { Notice } from '@/lib/notices'
import { signalFor } from '@/lib/signal'
import { SignalMark } from '../../atoms/SignalMark/SignalMark'
import './NoticeRow.css'

type Props = { notice: Notice; onSelect: () => void }

/** One notification as a menu row: its shape when it needs attention (lib/signal.ts), the title, one line of detail. */
export function NoticeRow({ notice, onSelect }: Props) {
  return (
    <button type="button" role="menuitem" tabIndex={-1} className="notice-row" onClick={onSelect}>
      <span className="notice-row__mark">{(() => {
        const kind = notice.inProgress ? 'running' : notice.id === 'stale' ? 'ageing' : signalFor(notice.tone)
        return kind ? <SignalMark kind={kind} /> : null
      })()}</span>
      <span className="notice-row__text">
        <span className="notice-row__title">{notice.title}</span>
        <span className="notice-row__detail">{notice.detail}</span>
      </span>
    </button>
  )
}
