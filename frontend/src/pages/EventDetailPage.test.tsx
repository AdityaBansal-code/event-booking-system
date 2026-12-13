import { screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Booking, EventDetails } from '../api/types'
import { asha, errorResponse, jsonResponse, renderWithProviders } from '../test/render'
import { EventDetailPage } from './EventDetailPage'

const rockNight: EventDetails = {
  id: 'e1',
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT',
  dateTime: '2099-09-01T18:00:00.000Z',
  ticketPrice: 499.5,
  seatsAvailable: 5,
}

const booking: Booking = {
  id: 'b1',
  userId: 'u1',
  eventId: 'e1',
  tickets: 2,
  unitPrice: 499.5,
  totalPrice: 999,
  status: 'CONFIRMED',
  bookedAt: '2026-06-01T10:00:00.000Z',
  cancelledAt: null,
}

type Respond = (url: string, init?: RequestInit) => Response | Promise<Response>

function renderPage(respond: Respond, route = '/events/e1') {
  const fetchFn = vi.fn<typeof fetch>(async (input, init) => respond(String(input), init))
  const view = renderWithProviders(
    <Routes>
      <Route path="/events/:id" element={<EventDetailPage />} />
    </Routes>,
    { user: asha, fetchFn, route },
  )
  return { fetchFn, ...view }
}

const serving = (event: EventDetails) => (_url: string, init?: RequestInit) =>
  init?.method === 'POST' ? jsonResponse(201, booking) : jsonResponse(200, event)

describe('EventDetailPage', () => {
  it('shows a loading indicator, then the event', async () => {
    renderPage(serving(rockNight))

    expect(screen.getByRole('status', { name: 'Loading event' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1, name: 'Rock Night' })).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading event' })).not.toBeInTheDocument()
  })

  it('asks the server for the event named in the address', async () => {
    const { fetchFn } = renderPage(serving(rockNight))

    await screen.findByRole('heading', { level: 1 })

    expect(String(fetchFn.mock.calls[0][0])).toBe('/api/events/e1')
  })

  it('shows the category, date, time, venue, price, seats and code', async () => {
    renderPage(serving(rockNight))
    await screen.findByRole('heading', { level: 1 })

    const details = screen.getByRole('list', { name: 'Event details' })
    expect(within(details).getByText('Tue, 1 Sept 2099')).toBeInTheDocument()
    expect(within(details).getByText('City Arena')).toBeInTheDocument()
    expect(within(details).getByText('5 seats left')).toBeInTheDocument()
    expect(within(details).getByText('ROCK-1')).toBeInTheDocument()
    expect(screen.getByText('Concert')).toBeInTheDocument()
  })

  it('shows a large photograph for the event', async () => {
    renderPage(serving(rockNight))
    await screen.findByRole('heading', { level: 1 })

    expect(document.querySelector('img')?.getAttribute('src')).toMatch(/^\/images\/events\/concert-\d\.jpg$/)
  })

  describe('scrolling to the ticket selector', () => {
    function stubScrollIntoView() {
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      return scrollIntoView
    }

    it('brings the booking panel into view when opened from a Book button', async () => {
      const scrollIntoView = stubScrollIntoView()
      renderPage(serving(rockNight), '/events/e1#tickets')

      await screen.findByRole('heading', { level: 1, name: 'Rock Night' })

      await waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
      expect(document.getElementById('tickets')).toBe(screen.getByRole('heading', { name: 'Get tickets' }).closest('section'))
    })

    it('leaves the page where it is when opened without the marker', async () => {
      const scrollIntoView = stubScrollIntoView()
      renderPage(serving(rockNight))

      await screen.findByRole('heading', { level: 1, name: 'Rock Night' })

      expect(scrollIntoView).not.toHaveBeenCalled()
    })
  })

  it('links back to all events', async () => {
    renderPage(serving(rockNight))

    expect(await screen.findByRole('link', { name: 'All events' })).toHaveAttribute('href', '/events')
  })

  it('says so when the event does not exist', async () => {
    renderPage(() => errorResponse(404, 'NOT_FOUND', 'Event not found'))

    expect(await screen.findByText('Event not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events')
  })

  it('shows the reason and a retry button when loading fails, and recovers on retry', async () => {
    let healthy = false
    const { user } = renderPage(() => (healthy ? jsonResponse(200, rockNight) : errorResponse(503, 'TEMPORARILY_BUSY', 'Too busy right now')))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too busy right now')

    healthy = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Rock Night' })).toBeInTheDocument()
  })

  it('books tickets and then shows the seats that are left', async () => {
    let booked = false
    const { user } = renderPage((_url, init) => {
      if (init?.method === 'POST') {
        booked = true
        return jsonResponse(201, booking)
      }
      return jsonResponse(200, { ...rockNight, seatsAvailable: booked ? 3 : 5 })
    })
    await screen.findByText('5 seats left')

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByRole('heading', { name: 'Booking confirmed' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('3 seats left')).toBeInTheDocument())
  })

  it('says sold out, with no booking form, when no seats are left', async () => {
    renderPage(serving({ ...rockNight, seatsAvailable: 0 }))

    expect(await screen.findAllByText('Sold out')).not.toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()
  })

  it('says the event started, with no booking form, once it has', async () => {
    renderPage(serving({ ...rockNight, dateTime: '2020-01-01T18:00:00.000Z' }))

    expect(await screen.findAllByText('Event started')).not.toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()
  })
})
