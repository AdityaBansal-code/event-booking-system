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

/** Events shown per page. A multiple of 2, 3 and 4 so the card grid has no ragged last row. */
export const EVENTS_PAGE_SIZE = 12

/** The plain list when nothing is filtered, otherwise the search endpoint with only the filled filters. */
export function buildEventsPath(filters: EventFilters, page = 1): string {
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

  const isFiltered = params.size > 0
  params.set('page', String(page))
  params.set('pageSize', String(EVENTS_PAGE_SIZE))

  return `${isFiltered ? '/api/events/search' : '/api/events'}?${params}`
}

/** One page of events, and how many events match in total across all pages. */
export interface EventsPage {
  events: EventDetails[]
  total: number
}

export async function listEvents(
  api: Pick<ApiClient, 'requestWithHeaders'>,
  filters: EventFilters,
  page = 1,
): Promise<EventsPage> {
  const { data, headers } = await api.requestWithHeaders<EventDetails[]>(buildEventsPath(filters, page))
  const reportedTotal = Number(headers.get('X-Total-Count'))

  return { events: data, total: Number.isInteger(reportedTotal) && headers.has('X-Total-Count') ? reportedTotal : data.length }
}

export function getEvent(api: Pick<ApiClient, 'request'>, id: string): Promise<EventDetails> {
  return api.request<EventDetails>(`/api/events/${encodeURIComponent(id)}`)
}

/** The admin's overview of the events that have not started. */
export interface EventSummary {
  upcomingEvents: number
  seatsAvailable: number
  almostFull: number
  soldOut: number
}

export function getEventSummary(api: Pick<ApiClient, 'request'>): Promise<EventSummary> {
  return api.request<EventSummary>('/api/events/summary')
}

/** What an admin supplies to create an event. */
export interface EventInput {
  eventCode: string
  name: string
  venue: string
  category: EventCategory
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
}

/** Seats are not editable here: they change only through add-seats, bookings and cancellations. */
export type EventChanges = Partial<Omit<EventInput, 'seatsAvailable'>>

type Api = Pick<ApiClient, 'request'>

export function createEvent(api: Api, input: EventInput): Promise<EventDetails> {
  return api.request<EventDetails>('/api/events', { method: 'POST', body: input })
}

export function updateEvent(api: Api, id: string, changes: EventChanges): Promise<EventDetails> {
  return api.request<EventDetails>(`/api/events/${id}`, { method: 'PUT', body: changes })
}

export function deleteEvent(api: Api, id: string): Promise<void> {
  return api.request<void>(`/api/events/${id}`, { method: 'DELETE' })
}

export function addSeats(api: Api, id: string, seats: number): Promise<EventDetails> {
  return api.request<EventDetails>(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats } })
}
