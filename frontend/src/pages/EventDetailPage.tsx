import { useEffect, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { CATEGORY_LABELS, type EventDetails } from '../api/types'
import { BookingPanel } from '../components/BookingPanel'
import { Container } from '../components/Container'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { ArrowLeftIcon, CalendarIcon, ClockIcon, MapPinIcon, SeatIcon, TicketIcon } from '../components/icons'
import { PosterImage } from '../components/PosterImage'
import { useAuth } from '../context/useAuth'
import { useEvent } from '../hooks/useEvent'
import { useNow } from '../hooks/useNow'
import { formatEventDay, formatEventTime, hasStarted } from '../lib/format'
import { posterFor } from '../lib/poster'
import { buttonClasses } from '../lib/buttonClasses'

/** At or below this many seats the page warns that the event is nearly full. */
const LOW_SEATS_THRESHOLD = 10

function describeAvailability(event: EventDetails, now: Date): { text: string; tone: string } {
  if (hasStarted(event.dateTime, now)) return { text: 'Event started', tone: 'text-ink' }
  if (event.seatsAvailable === 0) return { text: 'Sold out', tone: 'text-ink' }

  const seats = `${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} left`
  return { text: seats, tone: event.seatsAvailable <= LOW_SEATS_THRESHOLD ? 'text-warning' : 'text-success' }
}

function DetailRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 text-ink-muted">{icon}</span>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
        <p className="font-medium text-ink">{children}</p>
      </div>
    </li>
  )
}

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading event" className="flex flex-col gap-6">
      <div className="h-56 animate-pulse rounded-xl bg-line sm:h-72 lg:h-80" />
      <div className="h-10 w-2/3 animate-pulse rounded-lg bg-line" />
      <span className="sr-only">Loading event</span>
    </div>
  )
}

export function EventDetailPage() {
  const { id = '' } = useParams()
  const { api } = useAuth()
  const { status, event, error, reload } = useEvent(api, id)
  const now = useNow()
  const { hash } = useLocation()
  const eventId = event?.id

  // Opened from a "Book" button: bring the ticket selector into view once the event has loaded.
  useEffect(() => {
    if (hash === '#tickets' && eventId) document.getElementById('tickets')?.scrollIntoView()
  }, [hash, eventId])

  return (
    <Container className="py-6 sm:py-8">
      <Link to="/events" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink">
        <ArrowLeftIcon className="size-4" />
        All events
      </Link>

      {status === 'loading' && !event && <LoadingSkeleton />}

      {status === 'error' &&
        !event &&
        (error?.code === 'NOT_FOUND' ? (
          <EmptyState title="Event not found">
            <Link to="/events" className={buttonClasses('secondary')}>
              Browse events
            </Link>
          </EmptyState>
        ) : (
          <ErrorPanel message={error?.message ?? null} onRetry={reload} />
        ))}

      {event && (
        <>
          <PosterImage src={posterFor(event)} className="h-56 rounded-xl sm:h-72 lg:h-80" />

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem] lg:gap-12">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-accent">{CATEGORY_LABELS[event.category]}</p>
              <h1 className="mt-2 font-display text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
                {event.name}
              </h1>

              <ul aria-label="Event details" className="mt-8 grid gap-6 border-t border-line pt-8 sm:grid-cols-2">
                <DetailRow icon={<CalendarIcon />} label="Date">
                  {formatEventDay(event.dateTime)}
                </DetailRow>
                <DetailRow icon={<ClockIcon />} label="Time">
                  {formatEventTime(event.dateTime)}
                </DetailRow>
                <DetailRow icon={<MapPinIcon />} label="Venue">
                  {event.venue}
                </DetailRow>
                <DetailRow icon={<SeatIcon />} label="Availability">
                  <span className={describeAvailability(event, now).tone}>{describeAvailability(event, now).text}</span>
                </DetailRow>
                <DetailRow icon={<TicketIcon />} label="Event code">
                  <span className="font-mono text-sm">{event.eventCode}</span>
                </DetailRow>
              </ul>
            </div>

            <aside className="lg:sticky lg:top-24 lg:self-start">
              <BookingPanel event={event} now={now} onBooked={reload} onEventChanged={reload} />
              {status === 'error' && (
                <div className="mt-3">
                  <ErrorPanel message={error?.message ?? null} onRetry={reload} />
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </Container>
  )
}
