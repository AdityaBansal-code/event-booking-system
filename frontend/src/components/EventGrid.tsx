import type { EventDetails } from '../api/types'
import { EventCard } from './EventCard'

/** One column on phones, two on tablets, three on desktops: used by every list of events. */
const gridClasses = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'

interface EventGridProps {
  events: EventDetails[]
  now: Date
  /** True while a newer list is loading, so the old one is dimmed instead of vanishing. */
  busy?: boolean
  /** 2 when the list sits right under the page title, 3 when it sits under a section heading. */
  headingLevel?: 2 | 3
}

export function EventGrid({ events, now, busy = false, headingLevel = 3 }: EventGridProps) {
  return (
    <ul aria-busy={busy} className={`${gridClasses} transition-opacity ${busy ? 'opacity-60' : ''}`}>
      {events.map((event) => (
        <li key={event.id} className="h-full">
          <EventCard event={event} now={now} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  )
}

export function EventGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading events" className={gridClasses}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="aspect-[16/10] animate-pulse bg-line" />
          <div className="flex flex-col gap-3 p-4">
            <div className="h-3 w-1/2 animate-pulse rounded bg-line" />
            <div className="h-5 w-4/5 animate-pulse rounded bg-line" />
            <div className="h-3 w-2/5 animate-pulse rounded bg-line" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading events</span>
    </div>
  )
}
