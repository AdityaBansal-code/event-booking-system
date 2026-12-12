import { useState } from 'react'
import { EVENTS_PAGE_SIZE, hasActiveFilters, type EventFilters } from '../api/events'
import type { EventDetails } from '../api/types'
import { AddSeatsDialog } from '../components/AddSeatsDialog'
import { Button } from '../components/Button'
import { CategoryTag } from '../components/CategoryTag'
import { Container } from '../components/Container'
import { DeleteEventDialog } from '../components/DeleteEventDialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { EventFiltersForm } from '../components/EventFiltersForm'
import { EventFormDialog } from '../components/EventFormDialog'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { PosterImage } from '../components/PosterImage'
import { SummaryStrip } from '../components/SummaryStrip'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useEventSummary } from '../hooks/useEventSummary'
import { usePagedEvents } from '../hooks/usePagedEvents'
import { formatEventDay, formatEventTime, formatPrice } from '../lib/format'
import { posterFor } from '../lib/poster'

const SEARCH_PAUSE_MS = 300

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit' | 'seats' | 'delete'; eventId: string }

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading events" className="flex flex-col gap-3">
      {[0, 1, 2].map((placeholder) => (
        <div key={placeholder} className="h-28 animate-pulse rounded-xl border border-line bg-surface" />
      ))}
      <span className="sr-only">Loading events</span>
    </div>
  )
}

export function AdminPage() {
  const { api } = useAuth()
  const { showToast } = useToast()
  const [filters, setFilters] = useState<EventFilters>({})
  // The fields update on every keystroke; the server is only asked once typing pauses.
  const searchedFilters = useDebouncedValue(filters, SEARCH_PAUSE_MS)
  const { status, events, total, error, retry, page, setPage } = usePagedEvents(api, searchedFilters)
  const { summary, reload: reloadSummary } = useEventSummary(api)
  const filtered = hasActiveFilters(searchedFilters)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  // Only the id is kept, so a dialog always shows the freshest copy of the event.
  const target: EventDetails | undefined =
    dialog && dialog.kind !== 'create' ? events.find((event) => event.id === dialog.eventId) : undefined

  /** Closes the open dialog, tells the admin what happened, and reloads the list. */
  function finish(message: string) {
    setDialog(null)
    showToast(message)
    retry()
    reloadSummary()
  }

  return (
    <Container className="flex flex-col gap-6 py-8 sm:py-10">
      <PageHeader title="Manage events">
        <Button onClick={() => setDialog({ kind: 'create' })}>New event</Button>
      </PageHeader>

      <SummaryStrip summary={summary} />

      <EventFiltersForm value={filters} onChange={setFilters} />

      {status === 'error' && <ErrorPanel message={error} onRetry={retry} />}

      {status === 'loading' && events.length === 0 && <LoadingSkeleton />}

      {status === 'success' && events.length === 0 && (
        <EmptyState title={filtered ? 'No events match your filters' : 'No upcoming events'}>
          {filtered && (
            <Button variant="secondary" onClick={() => setFilters({})}>
              Clear filters
            </Button>
          )}
        </EmptyState>
      )}

      {events.length > 0 && (
        <ul className="flex flex-col gap-3">
          {events.map((event) => (
            <li
              key={event.id}
              aria-label={event.name}
              className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-card lg:flex-row lg:items-center"
            >
              <PosterImage src={posterFor(event)} className="aspect-[16/10] rounded-lg lg:w-36 lg:shrink-0" />

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <CategoryTag category={event.category} />
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{event.name}</h2>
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

      <Pagination page={page} pageSize={EVENTS_PAGE_SIZE} total={total} onPageChange={setPage} />

      {dialog?.kind === 'create' && (
        <EventFormDialog onClose={() => setDialog(null)} onSaved={() => finish('Event created')} />
      )}
      {dialog?.kind === 'edit' && target && (
        <EventFormDialog event={target} onClose={() => setDialog(null)} onSaved={() => finish('Changes saved')} />
      )}
      {dialog?.kind === 'seats' && target && (
        <AddSeatsDialog event={target} onClose={() => setDialog(null)} onSaved={() => finish('Seats added')} />
      )}
      {dialog?.kind === 'delete' && target && (
        <DeleteEventDialog event={target} onClose={() => setDialog(null)} onDeleted={() => finish('Event deleted')} />
      )}
    </Container>
  )
}
