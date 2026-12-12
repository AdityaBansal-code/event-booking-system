import { useState } from 'react'
import { EVENTS_PAGE_SIZE, type EventFilters } from '../api/events'
import type { ApiClient } from '../api/client'
import { useEvents } from './useEvents'

/**
 * One page of events plus the page controls. The chosen page only applies to the filters it was
 * chosen under, so changing the search starts again from page 1. If the current page empties
 * (events were deleted meanwhile), it steps back to the last page that still exists.
 */
export function usePagedEvents(api: ApiClient, filters: EventFilters) {
  const scope = JSON.stringify(filters)
  const [chosen, setChosen] = useState({ page: 1, scope })
  const page = chosen.scope === scope ? chosen.page : 1
  const loaded = useEvents(api, filters, page)

  const { status, events, total } = loaded
  // Adjusting state while rendering, the pattern React recommends for state derived from a response.
  if (status === 'success' && events.length === 0 && total > 0 && page > 1) {
    setChosen({ page: Math.ceil(total / EVENTS_PAGE_SIZE), scope })
  }

  return { ...loaded, page, setPage: (next: number) => setChosen({ page: next, scope }) }
}
