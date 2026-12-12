import { useState, type FormEvent } from 'react'
import { addSeats } from '../api/events'
import { ApiError } from '../api/client'
import type { EventDetails } from '../api/types'
import { useAuth } from '../context/useAuth'
import { Button } from './Button'
import { FormError } from './FormError'
import { Modal } from './Modal'
import { TextField } from './TextField'

interface AddSeatsDialogProps {
  event: EventDetails
  onClose: () => void
  onSaved: () => void
}

export function AddSeatsDialog({ event, onClose, onSaved }: AddSeatsDialogProps) {
  const { api } = useAuth()
  const [seatsText, setSeatsText] = useState('')
  const [problem, setProblem] = useState<string | undefined>()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault()
    if (submitting) return

    const seats = Number(seatsText)
    if (seatsText.trim() === '' || !Number.isInteger(seats) || seats < 1) {
      setProblem('Enter a whole number, 1 or more')
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      await addSeats(api, event.id, seats)
      onSaved()
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Add seats" onClose={onClose} dismissable={!submitting}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div>
          <p className="font-medium text-ink">{event.name}</p>
          <p className="text-sm text-ink-muted">{`${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} now`}</p>
        </div>
        <TextField
          label="Seats to add"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          data-autofocus
          value={seatsText}
          error={problem}
          onChange={(changeEvent) => {
            setSeatsText(changeEvent.target.value)
            setProblem(undefined)
          }}
        />

        <FormError message={error} />

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Adding…' : 'Add seats'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
