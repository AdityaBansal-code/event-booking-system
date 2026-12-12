import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { EventDetails } from '../api/types'
import { asha, renderWithProviders } from '../test/render'
import { EventsPage } from './EventsPage'

function eventNamed(name: string): EventDetails {
  return {
    id: name,
    eventCode: name.toUpperCase().replace(/\s/g, '-'),
    name,
    venue: 'City Arena',
    category: 'CONCERT',
    dateTime: '2099-09-01T18:00:00.000Z',
    ticketPrice: 500,
    seatsAvailable: 50,
  }
}

const manyEvents = (prefix: string, count = 12) => Array.from({ length: count }, (_, index) => eventNamed(`${prefix} ${index + 1}`))

function pageResponse(events: EventDetails[], total: number): Response {
  return new Response(JSON.stringify(events), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'X-Total-Count': String(total) },
  })
}

type Respond = (url: string) => Response | Promise<Response>

function renderEvents(respond: Respond) {
  const fetchFn = vi.fn<typeof fetch>(async (input) => respond(String(input)))
  return { fetchFn, ...renderWithProviders(<EventsPage />, { user: asha, fetchFn }) }
}

const requestedUrls = (fetchFn: ReturnType<typeof renderEvents>['fetchFn']) => fetchFn.mock.calls.map(([url]) => String(url))

describe('EventsPage paging', () => {
  it('shows where this page sits among all the matching events', async () => {
    renderEvents(() => pageResponse(manyEvents('Show'), 30))

    expect(await screen.findByText('Showing 1–12 of 30')).toBeInTheDocument()
  })

  it('has no pager when everything fits on one page', async () => {
    renderEvents(() => pageResponse([eventNamed('Only show')], 1))

    await screen.findByRole('heading', { name: 'Only show' })

    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('loads the next page when asked', async () => {
    const { user, fetchFn } = renderEvents((url) =>
      url.includes('page=2') ? pageResponse(manyEvents('Later'), 30) : pageResponse(manyEvents('Early'), 30),
    )
    await screen.findByRole('heading', { name: 'Early 1' })

    await user.click(screen.getByRole('button', { name: 'Next page' }))

    expect(await screen.findByRole('heading', { name: 'Later 1' })).toBeInTheDocument()
    expect(screen.getByText('Showing 13–24 of 30')).toBeInTheDocument()
    expect(requestedUrls(fetchFn)).toContain('/api/events?page=2&pageSize=12')
  })

  it('starts again from the first page when the search changes', async () => {
    const { user, fetchFn } = renderEvents((url) =>
      url.includes('/search') ? pageResponse([eventNamed('Jazz Evening')], 1) : pageResponse(manyEvents('Show'), 30),
    )
    await screen.findByRole('heading', { name: 'Show 1' })
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('Showing 13–24 of 30')

    await user.type(screen.getByLabelText('Event name'), 'jazz')

    expect(await screen.findByRole('heading', { name: 'Jazz Evening' })).toBeInTheDocument()
    const searches = requestedUrls(fetchFn).filter((url) => url.includes('/search'))
    expect(searches).toEqual(['/api/events/search?name=jazz&page=1&pageSize=12'])
  })

  it('steps back to a page that exists when the current one has emptied', async () => {
    const { user, fetchFn } = renderEvents((url) =>
      url.includes('page=2') ? pageResponse([], 12) : pageResponse(manyEvents('Show'), 30),
    )
    await screen.findByRole('heading', { name: 'Show 1' })

    await user.click(screen.getByRole('button', { name: 'Next page' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Show 1' })).toBeInTheDocument())
    expect(requestedUrls(fetchFn).at(-1)).toBe('/api/events?page=1&pageSize=12')
  })
})
