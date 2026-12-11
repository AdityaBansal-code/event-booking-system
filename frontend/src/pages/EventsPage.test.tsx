import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { EventDetails } from '../api/types'
import { asha, errorResponse, jsonResponse, renderWithProviders } from '../test/render'
import { EventsPage } from './EventsPage'

const rockNight: EventDetails = {
  id: 'e1',
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT',
  dateTime: '2099-09-01T18:00:00.000Z',
  ticketPrice: 499.5,
  seatsAvailable: 120,
}
const jazzEvening: EventDetails = {
  ...rockNight,
  id: 'e2',
  eventCode: 'JAZZ-1',
  name: 'Jazz Evening',
  venue: 'Blue Room',
  seatsAvailable: 0,
}

type Respond = (url: string) => Response | Promise<Response>

function renderEvents(respond: Respond) {
  const fetchFn = vi.fn<typeof fetch>(async (input) => respond(String(input)))
  return { fetchFn, ...renderWithProviders(<EventsPage />, { user: asha, fetchFn }) }
}

const searchCalls = (fetchFn: ReturnType<typeof renderEvents>['fetchFn']) =>
  fetchFn.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith('/api/events/search'))

describe('EventsPage', () => {
  it('shows a loading indicator and then the upcoming events', async () => {
    renderEvents(() => jsonResponse(200, [rockNight, jazzEvening]))

    expect(screen.getByRole('status', { name: 'Loading events' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Jazz Evening' })).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading events' })).not.toBeInTheDocument()
  })

  it('asks the server for the plain list first', async () => {
    const { fetchFn } = renderEvents(() => jsonResponse(200, [rockNight]))

    await screen.findByRole('heading', { name: 'Rock Night' })

    expect(String(fetchFn.mock.calls[0][0])).toBe('/api/events')
  })

  it('lets people book events with seats left and blocks sold-out ones', async () => {
    renderEvents(() => jsonResponse(200, [rockNight, jazzEvening]))

    await screen.findByRole('heading', { name: 'Rock Night' })

    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled()
  })

  it('says so when there are no upcoming events at all', async () => {
    renderEvents(() => jsonResponse(200, []))

    expect(await screen.findByText('No upcoming events')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })

  it('shows the reason and a retry button when loading fails, and recovers on retry', async () => {
    let healthy = false
    const { user } = renderEvents(() =>
      healthy
        ? jsonResponse(200, [rockNight])
        : errorResponse(503, 'TEMPORARILY_BUSY', 'Too many people are using the service right now, please try again in a moment'),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many people are using the service right now')

    healthy = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('searches after a pause in typing, with one request for what was typed', async () => {
    const { user, fetchFn } = renderEvents((url) =>
      url.includes('/search') ? jsonResponse(200, [jazzEvening]) : jsonResponse(200, [rockNight]),
    )
    await screen.findByRole('heading', { name: 'Rock Night' })

    await user.type(screen.getByLabelText('Event name'), 'jazz')

    expect(await screen.findByRole('heading', { name: 'Jazz Evening' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Rock Night' })).not.toBeInTheDocument()
    expect(searchCalls(fetchFn)).toEqual(['/api/events/search?name=jazz'])
  })

  it('says nothing matched, and clears the filters on request to show everything again', async () => {
    const { user } = renderEvents((url) =>
      url.includes('/search') ? jsonResponse(200, []) : jsonResponse(200, [rockNight]),
    )
    await screen.findByRole('heading', { name: 'Rock Night' })

    await user.type(screen.getByLabelText('Event name'), 'nothing like this')
    expect(await screen.findByText('No events match your filters')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])

    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument()
    expect(screen.getByLabelText('Event name')).toHaveValue('')
  })

  it('keeps the newest results when an older response arrives late', async () => {
    let releaseSlowList: (response: Response) => void = () => undefined
    const slowList = new Promise<Response>((resolve) => (releaseSlowList = resolve))
    const { user } = renderEvents((url) => (url.includes('/search') ? jsonResponse(200, [jazzEvening]) : slowList))

    await user.type(screen.getByLabelText('Event name'), 'jazz')
    expect(await screen.findByRole('heading', { name: 'Jazz Evening' })).toBeInTheDocument()

    releaseSlowList(jsonResponse(200, [rockNight]))

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Jazz Evening' })).toBeInTheDocument())
    expect(screen.queryByRole('heading', { name: 'Rock Night' })).not.toBeInTheDocument()
  })
})
