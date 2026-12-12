import { useState, type FormEvent } from 'react'
import { createEvent, updateEvent, type EventChanges, type EventInput } from '../api/events'
import { ApiError } from '../api/client'
import { CATEGORY_LABELS, EVENT_CATEGORIES, type EventCategory, type EventDetails } from '../api/types'
import { useAuth } from '../context/useAuth'
import { isoToLocalInput, localInputToIso } from '../lib/format'
import { Button } from './Button'
import { FormError } from './FormError'
import { Modal } from './Modal'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

interface Fields {
  eventCode: string
  name: string
  venue: string
  category: EventCategory
  dateTime: string
  ticketPrice: string
  seatsAvailable: string
}

type Problems = Partial<Record<keyof Fields, string>>

const REQUIRED = 'Required'

function validate(fields: Fields, includeSeats: boolean): Problems {
  const problems: Problems = {}

  for (const key of ['eventCode', 'name', 'venue', 'dateTime'] as const) {
    if (fields[key].trim() === '') problems[key] = REQUIRED
  }

  const price = fields.ticketPrice.trim()
  if (price === '') problems.ticketPrice = REQUIRED
  else if (!Number.isFinite(Number(price)) || Number(price) < 0) problems.ticketPrice = 'Enter a price of 0 or more'
  else if (!/^\d+(\.\d{1,2})?$/.test(price)) problems.ticketPrice = 'At most 2 decimal places'

  if (includeSeats) {
    const seats = fields.seatsAvailable.trim()
    if (seats === '') problems.seatsAvailable = REQUIRED
    else if (!Number.isInteger(Number(seats)) || Number(seats) < 0) {
      problems.seatsAvailable = 'Enter a whole number, 0 or more'
    }
  }

  return problems
}

function initialFields(event?: EventDetails): Fields {
  return {
    eventCode: event?.eventCode ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? EVENT_CATEGORIES[0],
    dateTime: event ? isoToLocalInput(event.dateTime) : '',
    ticketPrice: event ? String(event.ticketPrice) : '',
    seatsAvailable: '',
  }
}

/** Only what differs from the saved event, so an edit never overwrites a field the admin did not touch. */
function changesFrom(fields: Fields, event: EventDetails): EventChanges {
  const changes: EventChanges = {}
  if (fields.eventCode.trim() !== event.eventCode) changes.eventCode = fields.eventCode.trim()
  if (fields.name.trim() !== event.name) changes.name = fields.name.trim()
  if (fields.venue.trim() !== event.venue) changes.venue = fields.venue.trim()
  if (fields.category !== event.category) changes.category = fields.category
  if (fields.dateTime && localInputToIso(fields.dateTime) !== event.dateTime) {
    changes.dateTime = localInputToIso(fields.dateTime)
  }
  if (fields.ticketPrice.trim() !== '' && Number(fields.ticketPrice) !== event.ticketPrice) {
    changes.ticketPrice = Number(fields.ticketPrice)
  }
  return changes
}

interface EventFormDialogProps {
  /** Present when editing; absent when creating. */
  event?: EventDetails
  onClose: () => void
  onSaved: () => void
}

export function EventFormDialog({ event, onClose, onSaved }: EventFormDialogProps) {
  const { api } = useAuth()
  const editing = event !== undefined
  const [fields, setFields] = useState<Fields>(() => initialFields(event))
  const [problems, setProblems] = useState<Problems>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changes = editing ? changesFrom(fields, event) : {}
  const nothingChanged = editing && Object.keys(changes).length === 0

  function bind(key: keyof Fields) {
    return {
      value: fields[key],
      error: problems[key],
      onChange: (changeEvent: { target: { value: string } }) => {
        setFields((current) => ({ ...current, [key]: changeEvent.target.value }))
        setProblems((current) => ({ ...current, [key]: undefined }))
      },
    }
  }

  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault()
    if (submitting || nothingChanged) return

    const found = validate(fields, !editing)
    setProblems(found)
    if (Object.keys(found).length > 0) return

    setError(null)
    setSubmitting(true)
    try {
      if (editing) {
        await updateEvent(api, event.id, changes)
      } else {
        const input: EventInput = {
          eventCode: fields.eventCode.trim(),
          name: fields.name.trim(),
          venue: fields.venue.trim(),
          category: fields.category,
          dateTime: localInputToIso(fields.dateTime),
          ticketPrice: Number(fields.ticketPrice),
          seatsAvailable: Number(fields.seatsAvailable),
        }
        await createEvent(api, input)
      }
      onSaved()
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit event' : 'New event'} onClose={onClose} dismissable={!submitting}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Event code" data-autofocus {...bind('eventCode')} />
          <SelectField label="Category" value={fields.category} onChange={bind('category').onChange}>
            {EVENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField label="Name" {...bind('name')} />
        <TextField label="Venue" {...bind('venue')} />
        <TextField label="Date and time" type="datetime-local" {...bind('dateTime')} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Ticket price" type="number" min={0} step="0.01" inputMode="decimal" {...bind('ticketPrice')} />
          {!editing && <TextField label="Seats" type="number" min={0} step={1} inputMode="numeric" {...bind('seatsAvailable')} />}
        </div>

        <FormError message={error} />

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || nothingChanged}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
