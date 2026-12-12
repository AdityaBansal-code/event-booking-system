import { useState } from 'react'
import type { EventFilters } from '../api/events'
import type { EventDetails } from '../api/types'
import { AddSeatsDialog } from '../components/AddSeatsDialog'
import { Button } from '../components/Button'
import { DeleteEventDialog } from '../components/DeleteEventDialog'
import { EventFormDialog } from '../components/EventFormDialog'
import { useAuth } from '../context/useAuth'
import { useEvents } from '../hooks/useEvents'
import { formatEventDay, formatEventTime, formatPrice } from '../lib/format'

// A module-level constant, so the hook sees the same filters on every render.
const NO_FILTERS: EventFilters = {}

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit' | 'seats' | 'delete'; eventId: string }

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading events" className="flex flex-col gap-3">
      {[0, 1, 2].map((placeholder) => (
        <div key={placeholder} className="h-24 animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
      <span className="sr-only">Loading events</span>
    </div>
  )
}

export function AdminPage() {
  const { api } = useAuth()
  const { status, events, error, retry } = useEvents(api, NO_FILTERS)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  // Only the id is kept, so a dialog always shows the freshest copy of the event.
  const target: EventDetails | undefined =
    dialog && dialog.kind !== 'create' ? events.find((event) => event.id === dialog.eventId) : undefined

  function closeAndReload() {
    setDialog(null)
    retry()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold text-ink">Manage events</h1>
        <Button onClick={() => setDialog({ kind: 'create' })}>New event</Button>
      </div>

      {status === 'error' && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-danger-soft p-5 text-danger">
          <p>{error}</p>
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {status === 'loading' && events.length === 0 && <LoadingSkeleton />}

      {status === 'success' && events.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-8">
          <p className="font-display text-lg font-medium text-ink">No upcoming events</p>
        </div>
      )}

      {events.length > 0 && (
        <ul className="flex flex-col gap-3">
          {events.map((event) => (
            <li
              key={event.id}
              aria-label={event.name}
              className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <h2 className="font-display text-lg font-semibold text-ink">{event.name}</h2>
                  <span className="font-mono text-xs text-ink-muted">{event.eventCode}</span>
                </div>
                <p className="text-sm text-ink-muted">{event.venue}</p>
                <p className="text-sm text-ink-muted">{`${formatEventDay(event.dateTime)} · ${formatEventTime(event.dateTime)}`}</p>
                <p className="text-sm text-ink">
                  <span className="tabular-nums">{formatPrice(event.ticketPrice)}</span>
                  <span className="text-ink-muted">{' · '}</span>
                  <span className="tabular-nums">{`${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'}`}</span>
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  aria-label={`Edit ${event.name}`}
                  onClick={() => setDialog({ kind: 'edit', eventId: event.id })}
                >
                  Edit
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Add seats to ${event.name}`}
                  onClick={() => setDialog({ kind: 'seats', eventId: event.id })}
                >
                  Add seats
                </Button>
                <Button
                  variant="danger"
                  aria-label={`Delete ${event.name}`}
                  onClick={() => setDialog({ kind: 'delete', eventId: event.id })}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === 'create' && <EventFormDialog onClose={() => setDialog(null)} onSaved={closeAndReload} />}
      {dialog?.kind === 'edit' && target && (
        <EventFormDialog event={target} onClose={() => setDialog(null)} onSaved={closeAndReload} />
      )}
      {dialog?.kind === 'seats' && target && (
        <AddSeatsDialog event={target} onClose={() => setDialog(null)} onSaved={closeAndReload} />
      )}
      {dialog?.kind === 'delete' && target && (
        <DeleteEventDialog event={target} onClose={() => setDialog(null)} onDeleted={closeAndReload} />
      )}
    </div>
  )
}
