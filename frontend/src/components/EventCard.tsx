import { CATEGORY_LABELS, type EventDetails } from '../api/types'
import { formatEventDay, formatEventTime, formatPrice, hasStarted } from '../lib/format'
import { Button } from './Button'

/** At or below this many seats the card warns that the event is nearly full. */
const LOW_SEATS_THRESHOLD = 10

interface EventCardProps {
  event: EventDetails
  /** Owned by the page so every card agrees on the time, and tests can fix it. */
  now: Date
  onBook: (event: EventDetails) => void
}

/** A notch punched out of the card edge, like the stub of a paper ticket. */
function Notch({ className }: { className: string }) {
  return <span className={`absolute size-5 rounded-full border border-field/60 bg-page ${className}`} />
}

export function EventCard({ event, now, onBook }: EventCardProps) {
  const started = hasStarted(event.dateTime, now)
  const soldOut = event.seatsAvailable === 0
  const bookable = !started && !soldOut
  const lowOnSeats = bookable && event.seatsAvailable <= LOW_SEATS_THRESHOLD

  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface md:flex-row">
      <div className="flex flex-1 flex-col gap-3 p-5">
        <span className="w-fit rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
          {CATEGORY_LABELS[event.category]}
        </span>
        <h3 className="font-display text-xl font-semibold text-ink">{event.name}</h3>
        <div className="flex flex-col gap-1 text-sm text-ink-muted">
          <span>{event.venue}</span>
          <span className="flex flex-wrap gap-x-2">
            <span>{formatEventDay(event.dateTime)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatEventTime(event.dateTime)}</span>
          </span>
        </div>
      </div>

      {/* The perforation: vertical beside the card on wide screens, horizontal between its halves on phones. */}
      <div
        aria-hidden="true"
        className="relative border-t-2 border-dashed border-field/60 md:border-t-0 md:border-l-2"
      >
        <Notch className="-left-[11px] -top-[11px]" />
        <Notch className="-right-[11px] -top-[11px] md:right-auto md:top-auto md:-bottom-[11px] md:-left-[11px]" />
      </div>

      <div className="flex flex-col justify-between gap-4 p-5 md:w-60">
        <div className="flex flex-col gap-1">
          <p className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold tabular-nums text-ink">
              {formatPrice(event.ticketPrice)}
            </span>
            <span className="text-xs text-ink-muted">per ticket</span>
          </p>
          {bookable && (
            <span
              className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${
                lowOnSeats ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success'
              }`}
            >
              {lowOnSeats ? `Only ${event.seatsAvailable} left` : `${event.seatsAvailable} left`}
            </span>
          )}
        </div>
        <Button className="w-full" disabled={!bookable} onClick={() => onBook(event)}>
          {started ? 'Event started' : soldOut ? 'Sold out' : 'Book'}
        </Button>
      </div>
    </article>
  )
}
