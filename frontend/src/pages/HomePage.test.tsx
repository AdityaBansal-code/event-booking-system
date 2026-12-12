import { screen, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { EventDetails } from '../api/types'
import { asha, errorResponse, renderWithProviders } from '../test/render'
import { HomePage } from './HomePage'

function eventNamed(name: string, id = name): EventDetails {
  return {
    id,
    eventCode: id.toUpperCase(),
    name,
    venue: 'City Arena',
    category: 'CONCERT',
    dateTime: '2099-09-01T18:00:00.000Z',
    ticketPrice: 500,
    seatsAvailable: 50,
  }
}

const events = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'].map((name) => eventNamed(`Event ${name}`))

function listResponse(list: EventDetails[], total = list.length): Response {
  return new Response(JSON.stringify(list), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'X-Total-Count': String(total) },
  })
}

function Where() {
  const location = useLocation()
  return <p>{`at ${location.pathname}${location.search}`}</p>
}

function renderHome(respond: () => Response | Promise<Response>) {
  const fetchFn = vi.fn<typeof fetch>(async () => respond())
  return {
    fetchFn,
    ...renderWithProviders(
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<Where />} />
      </Routes>,
      { user: asha, fetchFn },
    ),
  }
}

describe('HomePage', () => {
  it('greets the user by first name', () => {
    renderHome(() => listResponse([]))

    expect(screen.getByRole('heading', { level: 1, name: 'Hello, Asha' })).toBeInTheDocument()
  })

  it('shows a loading indicator, then the three soonest events and the next three below', async () => {
    renderHome(() => listResponse(events, 40))

    expect(screen.getByRole('status', { name: 'Loading events' })).toBeInTheDocument()
    const soon = await screen.findByRole('region', { name: 'Happening soon' })
    expect(within(soon).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Event One',
      'Event Two',
      'Event Three',
    ])
    const more = screen.getByRole('region', { name: 'More to explore' })
    expect(within(more).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Event Four',
      'Event Five',
      'Event Six',
    ])
  })

  it('links to all events with the total number', async () => {
    renderHome(() => listResponse(events, 40))

    expect(await screen.findByRole('link', { name: /See all 40 events/ })).toHaveAttribute('href', '/events')
  })

  it('has a tile for every category, each opening the events of that category', async () => {
    renderHome(() => listResponse(events))

    const tiles = within(screen.getByRole('region', { name: 'Browse by category' }))
    expect(tiles.getByRole('link', { name: 'Sports' })).toHaveAttribute('href', '/events?category=SPORTS')
    expect(tiles.getAllByRole('link')).toHaveLength(5)
  })

  it('leaves out the second row when there are three events or fewer', async () => {
    renderHome(() => listResponse(events.slice(0, 2)))

    await screen.findByRole('region', { name: 'Happening soon' })

    expect(screen.queryByRole('region', { name: 'More to explore' })).not.toBeInTheDocument()
  })

  it('says so when there are no upcoming events', async () => {
    renderHome(() => listResponse([]))

    expect(await screen.findByText('No upcoming events')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /See all/ })).not.toBeInTheDocument()
  })

  it('shows the reason and a retry button when loading fails, and recovers on retry', async () => {
    let healthy = false
    const { user } = renderHome(() => (healthy ? listResponse(events) : errorResponse(503, 'TEMPORARILY_BUSY', 'Too busy right now')))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too busy right now')

    healthy = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('link', { name: 'Event One' })).toBeInTheDocument()
  })

  it('searches from the hero: opens the events page with the words typed', async () => {
    const { user } = renderHome(() => listResponse(events))

    await user.type(screen.getByRole('searchbox', { name: 'Event name' }), 'jazz night{Enter}')

    expect(await screen.findByText('at /events?name=jazz%20night')).toBeInTheDocument()
  })
})
