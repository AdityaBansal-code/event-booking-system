import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { bookTickets } from '../api/bookings'
import { ApiError } from '../api/client'
import type { Booking, EventDetails } from '../api/types'
import { useAuth } from '../context/useAuth'
import { formatEventDay, formatEventTime, formatPrice, totalPrice } from '../lib/format'
import { Button } from './Button'
import { FormError } from './FormError'
import { Modal } from './Modal'

/** Errors that mean the event changed under the user, so the page should reload it. */
const EVENT_CHANGED_CODES = ['TICKETS_EXCEED_AVAILABLE', 'EVENT_ALREADY_STARTED', 'NOT_FOUND']

function describeQuantityProblem(text: string, seatsLeft: number): string | null {
  if (text.trim() === '') return 'Enter the number of tickets'

  const quantity = Number(text)
  if (!Number.isInteger(quantity) || quantity < 1) return 'Tickets must be a whole number, 1 or more'
  if (seatsLeft === 0) return 'No seats are left'
  if (quantity > seatsLeft) return `Only ${seatsLeft} ${seatsLeft === 1 ? 'seat is' : 'seats are'} left`

  return null
}

const plural = (count: number) => (count === 1 ? 'ticket' : 'tickets')

interface BookingDialogProps {
  event: EventDetails
  onClose: () => void
  onBooked: (booking: Booking) => void
  /** Called when a failure shows the event is not as the page last saw it, so the page can reload it. */
  onEventChanged: () => void
}

export function BookingDialog({ event, onClose, onBooked, onEventChanged }: BookingDialogProps) {
  const { api } = useAuth()
  const inputId = useId()
  const problemId = `${inputId}-problem`
  const [quantityText, setQuantityText] = useState('1')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [booked, setBooked] = useState<Booking | null>(null)

  const quantity = Number(quantityText)
  const problem = describeQuantityProblem(quantityText, event.seatsAvailable)
  const validQuantity = problem === null

  function step(change: number) {
    const current = Number.isInteger(quantity) && quantity >= 1 ? quantity : 0
    const next = Math.min(Math.max(current + change, 1), Math.max(event.seatsAvailable, 1))
    setQuantityText(String(next))
  }

  async function handleConfirm() {
    if (!validQuantity || submitting) return

    setError(null)
    setSubmitting(true)
    try {
      const booking = await bookTickets(api, event.id, quantity)
      setBooked(booking)
      onBooked(booking)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.')
      if (failure instanceof ApiError && EVENT_CHANGED_CODES.includes(failure.code)) onEventChanged()
    } finally {
      setSubmitting(false)
    }
  }

  if (booked) {
    return (
      <Modal title="Booking confirmed" onClose={onClose}>
        <div className="flex flex-col gap-1 text-ink">
          <p className="font-medium">{`${booked.tickets} ${plural(booked.tickets)} for ${event.name}`}</p>
          <p className="text-sm text-ink-muted">{`${formatEventDay(event.dateTime)} · ${formatEventTime(event.dateTime)}`}</p>
          <p className="mt-2 font-display text-xl font-semibold tabular-nums">{`Total ${formatPrice(booked.totalPrice)}`}</p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button autoFocus onClick={onClose}>
            Done
          </Button>
          <Link to="/bookings" className="text-sm font-medium text-accent hover:underline">
            View my bookings
          </Link>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="Book tickets" onClose={onClose} dismissable={!submitting}>
      <div className="mb-5 flex flex-col gap-0.5">
        <p className="font-medium text-ink">{event.name}</p>
        <p className="text-sm text-ink-muted">{event.venue}</p>
        <p className="text-sm text-ink-muted">{`${formatEventDay(event.dateTime)} · ${formatEventTime(event.dateTime)}`}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          Tickets
        </label>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            aria-label="Fewer tickets"
            disabled={!(quantity > 1)}
            onClick={() => step(-1)}
            className="w-10 px-0"
          >
            −
          </Button>
          <input
            id={inputId}
            data-autofocus
            type="number"
            min={1}
            max={event.seatsAvailable}
            inputMode="numeric"
            value={quantityText}
            onChange={(changeEvent) => setQuantityText(changeEvent.target.value)}
            aria-invalid={validQuantity ? undefined : true}
            aria-describedby={validQuantity ? undefined : problemId}
            // The − and + buttons replace the browser's own spinner arrows.
            className={`h-10 w-20 [appearance:textfield] rounded-md border bg-surface px-3 text-center text-sm tabular-nums text-ink [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
              validQuantity ? 'border-field' : 'border-danger'
            }`}
          />
          <Button
            variant="secondary"
            aria-label="More tickets"
            disabled={quantity >= event.seatsAvailable}
            onClick={() => step(1)}
            className="w-10 px-0"
          >
            +
          </Button>
        </div>
        {problem && (
          <p id={problemId} className="text-sm text-danger">
            {problem}
          </p>
        )}
      </div>

      <div className="mt-5 flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <span className="text-sm text-ink-muted">
          {validQuantity ? `${quantity} × ${formatPrice(event.ticketPrice)}` : 'Total'}
        </span>
        <span data-testid="booking-total" className="font-display text-2xl font-semibold tabular-nums text-ink">
          {validQuantity ? formatPrice(totalPrice(event.ticketPrice, quantity)) : '—'}
        </span>
      </div>

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-5 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button onClick={handleConfirm} disabled={!validQuantity || submitting}>
          {submitting ? 'Booking…' : 'Confirm booking'}
        </Button>
      </div>
    </Modal>
  )
}
