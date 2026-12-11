import { useState } from 'react'
import { cancelBooking } from '../api/bookings'
import { ApiError } from '../api/client'
import type { BookingWithEvent } from '../api/types'
import { useAuth } from '../context/useAuth'
import { formatEventDay, formatEventTime, formatPrice } from '../lib/format'
import { Button } from './Button'
import { FormError } from './FormError'
import { Modal } from './Modal'

interface CancelBookingDialogProps {
  booking: BookingWithEvent
  onClose: () => void
  onCancelled: () => void
}

export function CancelBookingDialog({ booking, onClose, onCancelled }: CancelBookingDialogProps) {
  const { api } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    if (submitting) return

    setError(null)
    setSubmitting(true)
    try {
      await cancelBooking(api, booking.id)
      onCancelled()
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Cancel booking" onClose={onClose} dismissable={!submitting}>
      <div className="flex flex-col gap-0.5">
        <p className="font-medium text-ink">{booking.event.name}</p>
        <p className="text-sm text-ink-muted">{`${formatEventDay(booking.event.dateTime)} · ${formatEventTime(booking.event.dateTime)}`}</p>
        <p className="text-sm text-ink-muted">{`${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} · ${formatPrice(booking.totalPrice)}`}</p>
      </div>

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-5 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={submitting}>
          Keep booking
        </Button>
        <Button variant="danger" onClick={handleConfirm} disabled={submitting}>
          {submitting ? 'Cancelling…' : 'Cancel booking'}
        </Button>
      </div>
    </Modal>
  )
}
