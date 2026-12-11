import { dayEndIso, dayStartIso } from '../lib/format'
import type { ApiClient } from './client'
import type { EventCategory, EventDetails } from './types'

/** Everything is a string because it comes straight from form fields; empty means "not filtering". */
export interface EventFilters {
  name?: string
  venue?: string
  category?: EventCategory | ''
  fromDate?: string
  toDate?: string
  minPrice?: string
  maxPrice?: string
}

/** True when any filter is filled in; spaces alone do not count. */
export function hasActiveFilters(filters: EventFilters): boolean {
  return Object.values(filters).some((value) => typeof value === 'string' && value.trim() !== '')
}

/** The plain list when nothing is filtered, otherwise the search endpoint with only the filled filters. */
export function buildEventsPath(filters: EventFilters): string {
  const params = new URLSearchParams()

  const addText = (key: string, value?: string) => {
    const trimmed = value?.trim()
    if (trimmed) params.set(key, trimmed)
  }

  addText('name', filters.name)
  addText('venue', filters.venue)
  addText('category', filters.category)
  if (filters.fromDate) params.set('from', dayStartIso(filters.fromDate))
  if (filters.toDate) params.set('to', dayEndIso(filters.toDate))
  addText('minPrice', filters.minPrice)
  addText('maxPrice', filters.maxPrice)

  const query = params.toString()
  return query ? `/api/events/search?${query}` : '/api/events'
}

export function listEvents(api: Pick<ApiClient, 'request'>, filters: EventFilters): Promise<EventDetails[]> {
  return api.request<EventDetails[]>(buildEventsPath(filters))
}
