import { describe, expect, it, vi } from 'vitest'
import { addSeats, buildEventsPath, createEvent, deleteEvent, listEvents, updateEvent } from './events'
import type { EventDetails } from './types'

describe('buildEventsPath', () => {
  it('uses the plain list when there are no filters', () => {
    expect(buildEventsPath({})).toBe('/api/events')
  })

  it('uses the plain list when every filter is empty or only spaces', () => {
    expect(buildEventsPath({ name: '  ', venue: '', category: '', minPrice: '' })).toBe('/api/events')
  })

  it('sends only the filters that were filled in, trimmed', () => {
    const path = buildEventsPath({ name: '  rock ', category: 'CONCERT', minPrice: '100', maxPrice: '500' })

    expect(path).toBe('/api/events/search?name=rock&category=CONCERT&minPrice=100&maxPrice=500')
  })

  it('turns the chosen days into the start and end of those days', () => {
    const path = buildEventsPath({ fromDate: '2099-09-01', toDate: '2099-09-03' })

    expect(path).toBe(
      '/api/events/search?from=2099-09-01T00%3A00%3A00.000Z&to=2099-09-03T23%3A59%3A59.999Z',
    )
  })

  it('encodes special characters so they reach the server intact', () => {
    const path = buildEventsPath({ name: '100% & more', venue: 'Hall #1' })

    expect(path).toBe('/api/events/search?name=100%25+%26+more&venue=Hall+%231')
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
    const api = { request: vi.fn().mockResolvedValue(events) }

    const result = await listEvents(api, { name: 'rock' })

    expect(api.request).toHaveBeenCalledWith('/api/events/search?name=rock')
    expect(result).toEqual(events)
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
