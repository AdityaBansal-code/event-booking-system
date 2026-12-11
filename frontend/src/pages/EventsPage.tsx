import { useState } from 'react'
import { hasActiveFilters, type EventFilters } from '../api/events'
import { Button } from '../components/Button'
import { EventCard } from '../components/EventCard'
import { EventFiltersForm } from '../components/EventFiltersForm'
import { useAuth } from '../context/useAuth'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useEvents } from '../hooks/useEvents'
import { useNow } from '../hooks/useNow'

const SEARCH_PAUSE_MS = 300

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading events" className="flex flex-col gap-4">
      {[0, 1, 2].map((placeholder) => (
        <div key={placeholder} className="h-44 animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
      <span className="sr-only">Loading events</span>
    </div>
  )
}

export function EventsPage() {
  const { api } = useAuth()
  const [filters, setFilters] = useState<EventFilters>({})
  // The fields update on every keystroke; the server is only asked once typing pauses.
  const searchedFilters = useDebouncedValue(filters, SEARCH_PAUSE_MS)
  const { status, events, error, retry } = useEvents(api, searchedFilters)
  const now = useNow()

  const filtered = hasActiveFilters(searchedFilters)
  const refreshing = status === 'loading' && events.length > 0

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold text-ink">Upcoming events</h1>
      <EventFiltersForm value={filters} onChange={setFilters} />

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
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line p-8">
          <p className="font-display text-lg font-medium text-ink">
            {filtered ? 'No events match your filters' : 'No upcoming events'}
          </p>
          {filtered && (
            <Button variant="secondary" onClick={() => setFilters({})}>
              Clear filters
            </Button>
          )}
        </div>
      )}

      {events.length > 0 && (
        <ul aria-busy={refreshing} className={`flex flex-col gap-4 transition-opacity ${refreshing ? 'opacity-60' : ''}`}>
          {events.map((event) => (
            <li key={event.id}>
              {/* Booking opens a dialog from the next step; until then the button has nothing to open. */}
              <EventCard event={event} now={now} onBook={() => undefined} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
