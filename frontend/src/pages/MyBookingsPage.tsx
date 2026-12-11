import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { BookingStatus, BookingWithEvent } from '../api/types'
import { Button } from '../components/Button'
import { CancelBookingDialog } from '../components/CancelBookingDialog'
import { useAuth } from '../context/useAuth'
import { useMyBookings } from '../hooks/useMyBookings'
import { useNow } from '../hooks/useNow'
import { formatEventDay, formatEventTime, formatPrice, hasStarted } from '../lib/format'

const STATUS_LABELS: Record<BookingStatus, string> = { CONFIRMED: 'Confirmed', CANCELLED: 'Cancelled' }
const STATUS_CLASSES: Record<BookingStatus, string> = {
  CONFIRMED: 'bg-success-soft text-success',
  CANCELLED: 'bg-danger-soft text-danger',
}

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading bookings" className="flex flex-col gap-4">
      {[0, 1].map((placeholder) => (
        <div key={placeholder} className="h-32 animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
      <span className="sr-only">Loading bookings</span>
    </div>
  )
}

export function MyBookingsPage() {
  const { api } = useAuth()
  const { status, bookings, error, reload } = useMyBookings(api)
  const now = useNow()
  // Only the id is kept, so the dialog never shows a stale copy after a reload.
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const cancelling = bookings.find((booking) => booking.id === cancellingId)

  function canCancel(booking: BookingWithEvent) {
    return booking.status === 'CONFIRMED' && !hasStarted(booking.event.dateTime, now)
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold text-ink">My bookings</h1>

      {status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-danger-soft p-5 text-danger">
          <p>{error}</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {status === 'loading' && bookings.length === 0 && <LoadingSkeleton />}

      {status === 'success' && bookings.length === 0 && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line p-8">
          <p className="font-display text-lg font-medium text-ink">No bookings yet</p>
          <Link to="/" className="text-sm font-medium text-accent hover:underline">
            Browse events
          </Link>
        </div>
      )}

      {bookings.length > 0 && (
        <ul className="flex flex-col gap-4">
          {bookings.map((booking) => (
            <li
              key={booking.id}
              aria-label={booking.event.name}
              className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-semibold text-ink">{booking.event.name}</h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASSES[booking.status]}`}>
                    {STATUS_LABELS[booking.status]}
                  </span>
                </div>
                <p className="text-sm text-ink-muted">{booking.event.venue}</p>
                <p className="text-sm text-ink-muted">{`${formatEventDay(booking.event.dateTime)} · ${formatEventTime(booking.event.dateTime)}`}</p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <div className="flex flex-col sm:items-end">
                  <span className="text-sm text-ink-muted">{`${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`}</span>
                  <span className="font-display text-lg font-semibold tabular-nums text-ink">
                    {formatPrice(booking.totalPrice)}
                  </span>
                </div>
                {canCancel(booking) && (
                  <Button variant="danger" onClick={() => setCancellingId(booking.id)}>
                    Cancel booking
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {cancelling && (
        <CancelBookingDialog
          booking={cancelling}
          onClose={() => setCancellingId(null)}
          onCancelled={() => {
            setCancellingId(null)
            reload()
          }}
        />
      )}
    </div>
  )
}
