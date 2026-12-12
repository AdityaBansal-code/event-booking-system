import { describe, expect, it, vi } from 'vitest'
import { addSeats, buildEventsPath, createEvent, deleteEvent, getEvent, getEventSummary, listEvents, updateEvent } from './events'
import type { EventDetails } from './types'

describe('buildEventsPath', () => {
  it('uses the plain list when there are no filters', () => {
    expect(buildEventsPath({})).toBe('/api/events?page=1&pageSize=12')
  })

  it('uses the plain list when every filter is empty or only spaces', () => {
    expect(buildEventsPath({ name: '  ', venue: '', category: '', minPrice: '' })).toBe('/api/events?page=1&pageSize=12')
  })

  it('sends only the filters that were filled in, trimmed', () => {
    const path = buildEventsPath({ name: '  rock ', category: 'CONCERT', minPrice: '100', maxPrice: '500' })

    expect(path).toBe('/api/events/search?name=rock&category=CONCERT&minPrice=100&maxPrice=500&page=1&pageSize=12')
  })

  it('turns the chosen days into the start and end of those days', () => {
    const path = buildEventsPath({ fromDate: '2099-09-01', toDate: '2099-09-03' })

    expect(path).toBe(
      '/api/events/search?from=2099-09-01T00%3A00%3A00.000Z&to=2099-09-03T23%3A59%3A59.999Z&page=1&pageSize=12',
    )
  })

  it('encodes special characters so they reach the server intact', () => {
    const path = buildEventsPath({ name: '100% & more', venue: 'Hall #1' })

    expect(path).toBe('/api/events/search?name=100%25+%26+more&venue=Hall+%231&page=1&pageSize=12')
  })

  it('asks for the requested page of the plain list', () => {
    expect(buildEventsPath({}, 3)).toBe('/api/events?page=3&pageSize=12')
  })

  it('asks for the requested page of a search', () => {
    expect(buildEventsPath({ name: 'rock' }, 2)).toBe('/api/events/search?name=rock&page=2&pageSize=12')
  })
})

describe('listEvents', () => {
  it('asks the server for the events matching the filters and returns them', async () => {
    const events: EventDetails[] = [
      {
        id: 'e1',
        eventCode: 'ROCK-1',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'CONCERT',
        dateTime: '2099-09-01T18:00:00.000Z',
        ticketPrice: 499.5,
        seatsAvailable: 100,
      },
    ]
    const headers = new Headers({ 'X-Total-Count': '30' })
    const api = { requestWithHeaders: vi.fn().mockResolvedValue({ data: events, headers }) }

    const result = await listEvents(api, { name: 'rock' }, 2)

    expect(api.requestWithHeaders).toHaveBeenCalledWith('/api/events/search?name=rock&page=2&pageSize=12')
    expect(result).toEqual({ events, total: 30 })
  })

  it.each([['missing', undefined], ['not a number', 'many']])(
    'falls back to the number of events received when the total is %s',
    async (_label, header) => {
      const headers = new Headers(header === undefined ? {} : { 'X-Total-Count': header })
      const api = { requestWithHeaders: vi.fn().mockResolvedValue({ data: [{ id: 'e1' }, { id: 'e2' }], headers }) }

      const result = await listEvents(api, {})

      expect(result.total).toBe(2)
    },
  )
})

describe('getEvent', () => {
  it('asks the server for that one event', async () => {
    const event = { id: 'e1', name: 'Rock Night' }
    const api = { request: vi.fn().mockResolvedValue(event) }

    const result = await getEvent(api, 'e1')

    expect(api.request).toHaveBeenCalledWith('/api/events/e1')
    expect(result).toBe(event)
  })

  it('encodes the id so an odd address cannot reach another route', async () => {
    const api = { request: vi.fn().mockResolvedValue({}) }

    await getEvent(api, 'a/b?c')

    expect(api.request).toHaveBeenCalledWith('/api/events/a%2Fb%3Fc')
  })
})

describe('getEventSummary', () => {
  it('asks the server for the overview figures', async () => {
    const summary = { upcomingEvents: 3, seatsAvailable: 90, almostFull: 1, soldOut: 0 }
    const api = { request: vi.fn().mockResolvedValue(summary) }

    const result = await getEventSummary(api)

    expect(api.request).toHaveBeenCalledWith('/api/events/summary')
    expect(result).toBe(summary)
  })
})

describe('admin event calls', () => {
  const input = {
    eventCode: 'ROCK-1',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'CONCERT' as const,
    dateTime: '2099-09-01T18:00:00.000Z',
    ticketPrice: 499.5,
    seatsAvailable: 120,
  }

  it('creates an event', async () => {
    const api = { request: vi.fn().mockResolvedValue({ id: 'e1', ...input }) }

    await createEvent(api, input)

    expect(api.request).toHaveBeenCalledWith('/api/events', { method: 'POST', body: input })
  })

  it('updates only the changed fields of an event', async () => {
    const api = { request: vi.fn().mockResolvedValue({}) }

    await updateEvent(api, 'e1', { name: 'Rock Night 2' })

    expect(api.request).toHaveBeenCalledWith('/api/events/e1', { method: 'PUT', body: { name: 'Rock Night 2' } })
  })

  it('deletes an event', async () => {
    const api = { request: vi.fn().mockResolvedValue(undefined) }

    await deleteEvent(api, 'e1')

    expect(api.request).toHaveBeenCalledWith('/api/events/e1', { method: 'DELETE' })
  })

  it('adds seats to an event', async () => {
    const api = { request: vi.fn().mockResolvedValue({}) }

    await addSeats(api, 'e1', 50)

    expect(api.request).toHaveBeenCalledWith('/api/events/e1/add-seats', { method: 'POST', body: { seats: 50 } })
  })
})
