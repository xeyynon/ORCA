import type { ReactNode } from 'react'
import './StatusGroup.css'

type Props = {
  /** Sentence case, such as "Needs attention". */
  title: string
  count: number
  /** StatusRow items. */
  children: ReactNode
}

/** A titled list of rows that share a state, with how many there are. Layout only. */
export function StatusGroup({ title, count, children }: Props) {
  const id = `status-group-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return (
    <section className="status-group" aria-labelledby={id}>
      <h2 className="status-group__title" id={id}>{title} <span className="status-group__count">{count}</span></h2>
      <ul className="status-group__list">{children}</ul>
    </section>
  )
}
