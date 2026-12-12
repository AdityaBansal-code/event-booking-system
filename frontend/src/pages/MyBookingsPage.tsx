import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { BookingStatus, BookingWithEvent } from '../api/types'
import { buttonClasses } from '../lib/buttonClasses'
import { Button } from '../components/Button'
import { CancelBookingDialog } from '../components/CancelBookingDialog'
import { CategoryTag } from '../components/CategoryTag'
import { Container } from '../components/Container'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { CalendarIcon, CheckIcon, CloseIcon, MapPinIcon } from '../components/icons'
import { PageHeader } from '../components/PageHeader'
import { PosterImage } from '../components/PosterImage'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { useMyBookings } from '../hooks/useMyBookings'
import { useNow } from '../hooks/useNow'
import { formatEventDay, formatEventTime, formatPrice, hasStarted } from '../lib/format'
import { posterFor } from '../lib/poster'

const STATUS_LABELS: Record<BookingStatus, string> = { CONFIRMED: 'Confirmed', CANCELLED: 'Cancelled' }
const STATUS_CLASSES: Record<BookingStatus, string> = {
  CONFIRMED: 'bg-success-soft text-success',
  CANCELLED: 'bg-danger-soft text-danger',
}

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading bookings" className="flex flex-col gap-4">
      {[0, 1].map((placeholder) => (
        <div key={placeholder} className="h-36 animate-pulse rounded-xl border border-line bg-surface" />
      ))}
      <span className="sr-only">Loading bookings</span>
    </div>
  )
}

export function MyBookingsPage() {
  const { api } = useAuth()
  const { showToast } = useToast()
  const { status, bookings, error, reload } = useMyBookings(api)
  const now = useNow()
  // Only the id is kept, so the dialog never shows a stale copy after a reload.
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const cancelling = bookings.find((booking) => booking.id === cancellingId)

  function canCancel(booking: BookingWithEvent) {
    return booking.status === 'CONFIRMED' && !hasStarted(booking.event.dateTime, now)
  }

  return (
    <Container className="flex flex-col gap-6 py-8 sm:py-10">
      <PageHeader title="My bookings" />

      {status === 'error' && <ErrorPanel message={error} onRetry={reload} />}

      {status === 'loading' && bookings.length === 0 && <LoadingSkeleton />}

      {status === 'success' && bookings.length === 0 && (
        <EmptyState title="No bookings yet">
          <Link to="/events" className={buttonClasses('secondary')}>
            Browse events
          </Link>
        </EmptyState>
      )}

      {bookings.length > 0 && (
        <ul className="flex flex-col gap-4">
          {bookings.map((booking) => {
            const cancelled = booking.status === 'CANCELLED'
            return (
              <li
                key={booking.id}
                aria-label={booking.event.name}
                className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-stretch"
              >
                <Link to={`/events/${booking.event.id}`} tabIndex={-1} aria-hidden="true" className="group block sm:w-48 sm:shrink-0">
                  <PosterImage
                    src={posterFor(booking.event)}
                    className={`aspect-[16/10] rounded-lg sm:aspect-auto sm:h-full sm:min-h-32 ${cancelled ? 'opacity-50 grayscale' : ''}`}
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_CLASSES[booking.status]}`}
                    >
                      {cancelled ? <CloseIcon className="size-3.5" /> : <CheckIcon className="size-3.5" />}
                      {STATUS_LABELS[booking.status]}
                    </span>
                    <CategoryTag category={booking.event.category} />
                  </div>
                  <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
                    <Link to={`/events/${booking.event.id}`} className="hover:underline">
                      {booking.event.name}
                    </Link>
                  </h2>
                  <div className="flex flex-col gap-1 text-sm text-ink-muted">
                    <p className="flex items-center gap-1.5">
                      <MapPinIcon className="size-4 shrink-0" />
                      {booking.event.venue}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <CalendarIcon className="size-4 shrink-0" />
                      {`${formatEventDay(booking.event.dateTime)} · ${formatEventTime(booking.event.dateTime)}`}
                    </p>
                    <p className="pl-[1.375rem]">{`Booked ${formatEventDay(booking.bookedAt)}`}</p>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-4 border-t border-line pt-4 sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                  <div className="flex flex-col sm:items-end">
                    <span className="text-sm text-ink-muted">{`${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`}</span>
                    <span className="text-xl font-semibold tabular-nums text-ink">{formatPrice(booking.totalPrice)}</span>
                  </div>
                  {canCancel(booking) && (
                    <Button variant="danger" onClick={() => setCancellingId(booking.id)}>
                      Cancel booking
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {cancelling && (
        <CancelBookingDialog
          booking={cancelling}
          onClose={() => setCancellingId(null)}
          onCancelled={() => {
            setCancellingId(null)
            showToast('Your booking was cancelled')
            reload()
          }}
        />
      )}
    </Container>
  )
}
