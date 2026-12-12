import { Link } from 'react-router-dom'
import type { EventDetails } from '../api/types'
import { formatEventDay, formatEventTime, formatPrice, hasStarted } from '../lib/format'
import { posterFor } from '../lib/poster'
import { CategoryTag } from './CategoryTag'
import { MapPinIcon } from './icons'
import { PosterImage } from './PosterImage'

/** At or below this many seats the card warns that the event is nearly full. */
const LOW_SEATS_THRESHOLD = 10

interface EventCardProps {
  event: EventDetails
  /** Owned by the page so every card agrees on the time, and tests can fix it. */
  now: Date
}

export function EventCard({ event, now }: EventCardProps) {
  const started = hasStarted(event.dateTime, now)
  const soldOut = event.seatsAvailable === 0
  const bookable = !started && !soldOut
  const lowOnSeats = bookable && event.seatsAvailable <= LOW_SEATS_THRESHOLD
  const unavailableLabel = started ? 'Event started' : soldOut ? 'Sold out' : null

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative">
        <PosterImage src={posterFor(event)} className="aspect-[16/10]" />
        {unavailableLabel && (
          <span className="absolute left-3 top-3 rounded-md bg-ink px-2.5 py-1 text-xs font-semibold text-white">
            {unavailableLabel}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-wide text-accent">
          <span>{formatEventDay(event.dateTime)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatEventTime(event.dateTime)}</span>
        </p>

        <h3 className="font-display text-xl font-semibold leading-snug tracking-tight text-ink">
          {/* The link stretches over the whole card, so the card is one big target with one name. */}
          <Link to={`/events/${event.id}`} className="after:absolute after:inset-0 after:content-['']">
            {event.name}
          </Link>
        </h3>

        <p className="flex items-center gap-1.5 text-sm text-ink-muted">
          <MapPinIcon className="size-4 shrink-0" />
          <span>{event.venue}</span>
        </p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3">
          <div className="flex flex-col">
            <span className="text-lg font-semibold tabular-nums text-ink">{formatPrice(event.ticketPrice)}</span>
            {bookable && (
              <span className={`text-xs font-medium ${lowOnSeats ? 'text-warning' : 'text-success'}`}>
                {lowOnSeats ? `Only ${event.seatsAvailable} left` : `${event.seatsAvailable} left`}
              </span>
            )}
          </div>
          <CategoryTag category={event.category} />
        </div>
      </div>
    </article>
  )
}
