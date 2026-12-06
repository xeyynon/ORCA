import type { ReactNode } from 'react'
import { formatBuildDate } from '@/lib/builds'
import { Brand } from '../../molecules/Brand/Brand'
import { PausedSky } from '../../organisms/PausedSky/PausedSky'
import './PausedView.css'

type Props = {
  /** The day ORCA was paused, YYYY-MM-DD. */
  since: string
  /** Right end of the top bar: the theme toggle. */
  corner?: ReactNode
}

const REPO = 'https://github.com/xeyynon/ORCA'

/**
 * Shown on every address while ORCA's server is switched off (lib/paused.ts). It says what stopped, what that means
 * for a visitor, and what is still open, in plain words. Nothing on it calls the server.
 */
export function PausedView({ since, corner }: Props) {
  return (
    <main className="paused-view">
      <header className="paused-view__bar">
        <Brand size="bar" />
        {corner}
      </header>
      <article className="paused-view__card" aria-labelledby="paused-title">
        <div className="paused-view__sky"><PausedSky /></div>
        <div className="paused-view__body">
          <h1 id="paused-title" className="paused-view__title">ORCA is paused</h1>
          <p className="paused-view__lead">We have switched off ORCA’s server for now, while we decide what comes next.</p>
          <p className="paused-view__text">
            The globe, the close-approach search, Ask ORCA and the reports all run on that server, so they are not
            available until it is back on.
          </p>
          <section className="paused-view__open" aria-labelledby="paused-open">
            <h2 id="paused-open" className="paused-view__label">Still open</h2>
            <p className="paused-view__text">
              The code is on <a className="paused-view__link" href={REPO} target="_blank" rel="noreferrer">GitHub</a>.
              You can run your own copy on a computer, with the same free public orbit data, and read how the search
              works and what it cannot tell you.
            </p>
          </section>
          <p className="paused-view__meta">
            Paused since <time dateTime={since}>{formatBuildDate(since)}</time>. This page will change when ORCA is back.
          </p>
        </div>
      </article>
      <p className="paused-view__foot">ORCA is a final-year capstone project at VIT-AP, built for learning and research.</p>
    </main>
  )
}
