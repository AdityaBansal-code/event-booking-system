import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EVENTS_PAGE_SIZE, hasActiveFilters, type EventFilters } from '../api/events'
import { EVENT_CATEGORIES, type EventCategory } from '../api/types'
import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { EventFiltersForm } from '../components/EventFiltersForm'
import { EventGrid, EventGridSkeleton } from '../components/EventGrid'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { useAuth } from '../context/useAuth'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useNow } from '../hooks/useNow'
import { usePagedEvents } from '../hooks/usePagedEvents'

const SEARCH_PAUSE_MS = 300

/** The header search and the category tiles open this page with filters in the address; they are the starting point. */
function filtersFromAddress(params: URLSearchParams): EventFilters {
  const category = params.get('category')
  return {
    name: params.get('name') ?? undefined,
    category: EVENT_CATEGORIES.includes(category as EventCategory) ? (category as EventCategory) : undefined,
  }
}

export function EventsPage() {
  const { api } = useAuth()
  const [params] = useSearchParams()
  // Only the starting point comes from the address; typing in the form does not rewrite it.
  const [filters, setFilters] = useState<EventFilters>(() => filtersFromAddress(params))
  // The fields update on every keystroke; the server is only asked once typing pauses.
  const searchedFilters = useDebouncedValue(filters, SEARCH_PAUSE_MS)
  const { status, events, total, error, retry, page, setPage } = usePagedEvents(api, searchedFilters)
  const now = useNow()

  const filtered = hasActiveFilters(searchedFilters)
  const refreshing = status === 'loading' && events.length > 0

  return (
    <Container className="flex flex-col gap-6 py-8 sm:py-10">
      <PageHeader title="Upcoming events" />
      <EventFiltersForm value={filters} onChange={setFilters} />

      {status === 'error' && <ErrorPanel message={error} onRetry={retry} />}

      {status === 'loading' && events.length === 0 && <EventGridSkeleton count={6} />}

      {status === 'success' && events.length === 0 && (
        <EmptyState title={filtered ? 'No events match your filters' : 'No upcoming events'}>
          {filtered && (
            <Button variant="secondary" onClick={() => setFilters({})}>
              Clear filters
            </Button>
          )}
        </EmptyState>
      )}

      {events.length > 0 && <EventGrid events={events} now={now} busy={refreshing} headingLevel={2} />}

      <Pagination page={page} pageSize={EVENTS_PAGE_SIZE} total={total} onPageChange={setPage} />
    </Container>
  )
}
