import { useState } from 'react'
import { deleteEvent } from '../api/events'
import { ApiError } from '../api/client'
import type { EventDetails } from '../api/types'
import { useAuth } from '../context/useAuth'
import { formatEventDay, formatEventTime } from '../lib/format'
import { Button } from './Button'
import { FormError } from './FormError'
import { Modal } from './Modal'

interface DeleteEventDialogProps {
  event: EventDetails
  onClose: () => void
  onDeleted: () => void
}

export function DeleteEventDialog({ event, onClose, onDeleted }: DeleteEventDialogProps) {
  const { api } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    if (submitting) return

    setError(null)
    setSubmitting(true)
    try {
      await deleteEvent(api, event.id)
      onDeleted()
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Delete event" onClose={onClose} dismissable={!submitting}>
      <div className="flex flex-col gap-0.5">
        <p className="font-medium text-ink">{event.name}</p>
        <p className="text-sm text-ink-muted">{`${formatEventDay(event.dateTime)} · ${formatEventTime(event.dateTime)}`}</p>
      </div>

      <div className="mt-4">
        <FormError message={error} />
      </div>

      <div className="mt-5 flex justify-end gap-3">
        <Button variant="secondary" data-autofocus onClick={onClose} disabled={submitting}>
          Keep event
        </Button>
        <Button variant="danger" onClick={handleConfirm} disabled={submitting}>
          {submitting ? 'Deleting…' : 'Delete event'}
        </Button>
      </div>
    </Modal>
  )
}
