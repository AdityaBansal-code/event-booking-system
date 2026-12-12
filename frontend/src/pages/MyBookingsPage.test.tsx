import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { BookingWithEvent } from '../api/types'
import { asha, errorResponse, jsonResponse, renderWithProviders } from '../test/render'
import { MyBookingsPage } from './MyBookingsPage'

const upcoming: BookingWithEvent = {
  id: 'b1',
  userId: 'u1',
  eventId: 'e1',
  tickets: 2,
  unitPrice: 499.5,
  totalPrice: 999,
  status: 'CONFIRMED',
  bookedAt: '2026-06-01T10:00:00.000Z',
  cancelledAt: null,
  event: {
    id: 'e1',
    eventCode: 'ROCK-1',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'CONCERT',
    dateTime: '2099-09-01T18:00:00.000Z',
  },
}
const cancelled: BookingWithEvent = {
  ...upcoming,
  id: 'b2',
  status: 'CANCELLED',
  cancelledAt: '2026-06-02T10:00:00.000Z',
  event: { ...upcoming.event, id: 'e2', name: 'Jazz Evening' },
}
const past: BookingWithEvent = {
  ...upcoming,
  id: 'b3',
  event: { ...upcoming.event, id: 'e3', name: 'Old Gig', dateTime: '2020-01-01T18:00:00.000Z' },
}

type Respond = (url: string, init?: RequestInit) => Response | Promise<Response>

function renderBookings(respond: Respond) {
  const fetchFn = vi.fn<typeof fetch>(async (input, init) => respond(String(input), init))
  return { fetchFn, ...renderWithProviders(<MyBookingsPage />, { user: asha, fetchFn }) }
}

const cardOf = (name: string) => screen.getByRole('listitem', { name })

describe('MyBookingsPage', () => {
  it('shows a loading indicator and then each booking with its event, tickets, total and status', async () => {
    renderBookings(() => jsonResponse(200, [upcoming, cancelled]))

    expect(screen.getByRole('status', { name: 'Loading bookings' })).toBeInTheDocument()

    const card = await waitFor(() => cardOf('Rock Night'))
    expect(within(card).getByText('City Arena')).toBeInTheDocument()
    expect(within(card).getByText('2 tickets')).toBeInTheDocument()
    expect(within(card).getByText('₹999.00')).toBeInTheDocument()
    expect(within(card).getByText('Confirmed')).toBeInTheDocument()
    expect(within(cardOf('Jazz Evening')).getByText('Cancelled')).toBeInTheDocument()
  })

  it('shows when each booking was made and links to its event', async () => {
    renderBookings(() => jsonResponse(200, [upcoming]))

    const card = await screen.findByRole('listitem', { name: 'Rock Night' })

    expect(within(card).getByText('Booked Mon, 1 Jun 2026')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Rock Night' })).toHaveAttribute('href', '/events/e1')
  })

  it('says so when there are no bookings, with a link to the events', async () => {
    renderBookings(() => jsonResponse(200, []))

    expect(await screen.findByText('No bookings yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events')
  })

  it('offers Cancel only on confirmed bookings whose event has not started', async () => {
    renderBookings(() => jsonResponse(200, [upcoming, cancelled, past]))

    await screen.findByRole('listitem', { name: 'Rock Night' })

    expect(within(cardOf('Rock Night')).getByRole('button', { name: 'Cancel booking' })).toBeEnabled()
    expect(within(cardOf('Jazz Evening')).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
    expect(within(cardOf('Old Gig')).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('shows an error with a way to retry when the bookings cannot be loaded', async () => {
    let attempts = 0
    const { user } = renderBookings(() =>
      ++attempts === 1 ? errorResponse(500, 'INTERNAL_ERROR', 'Something went wrong') : jsonResponse(200, [upcoming]),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('listitem', { name: 'Rock Night' })).toBeInTheDocument()
  })

  describe('cancelling', () => {
    const respondWith = (afterCancel: () => Response) => (url: string, init?: RequestInit) => {
      if (url === '/api/bookings/b1/cancel' && init?.method === 'POST') return afterCancel()
      return jsonResponse(200, [upcoming])
    }

    it('asks for confirmation first and does nothing if the user keeps the booking', async () => {
      const { user, fetchFn } = renderBookings(respondWith(() => jsonResponse(200, { ...upcoming, status: 'CANCELLED' })))
      await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))

      const dialog = screen.getByRole('dialog', { name: 'Cancel booking' })
      expect(within(dialog).getByText(/Rock Night/)).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Keep booking' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(fetchFn.mock.calls.some(([url]) => String(url).endsWith('/cancel'))).toBe(false)
    })

    it('cancels the booking once confirmed and then shows it as cancelled', async () => {
      let cancelledOnServer = false
      const { user } = renderBookings((url, init) => {
        if (url.endsWith('/cancel') && init?.method === 'POST') {
          cancelledOnServer = true
          return jsonResponse(200, { ...upcoming, status: 'CANCELLED' })
        }
        return jsonResponse(200, [cancelledOnServer ? { ...upcoming, status: 'CANCELLED' } : upcoming])
      })
      await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel booking' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(await within(cardOf('Rock Night')).findByText('Cancelled')).toBeInTheDocument()
      expect(within(cardOf('Rock Night')).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
    })

    it('confirms the cancellation with a notification', async () => {
      const { user } = renderBookings(respondWith(() => jsonResponse(200, { ...upcoming, status: 'CANCELLED' })))
      await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))

      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel booking' }))

      expect(await screen.findByText('Your booking was cancelled')).toBeInTheDocument()
    })

    it('keeps the dialog open and shows the reason when the server refuses', async () => {
      const { user } = renderBookings(
        respondWith(() => errorResponse(409, 'BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled')),
      )
      await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel booking' }))

      expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
        'This booking is already cancelled',
      )
    })

    it('blocks a second request while the first is in progress', async () => {
      let release: (response: Response) => void = () => {}
      const pending = new Promise<Response>((resolve) => (release = resolve))
      const { user, fetchFn } = renderBookings((url, init) =>
        url.endsWith('/cancel') && init?.method === 'POST' ? pending : jsonResponse(200, [upcoming]),
      )
      await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
      const dialog = screen.getByRole('dialog')
      await user.click(within(dialog).getByRole('button', { name: 'Cancel booking' }))

      expect(within(dialog).getByRole('button', { name: 'Cancelling…' })).toBeDisabled()
      expect(within(dialog).getByRole('button', { name: 'Keep booking' })).toBeDisabled()

      release(jsonResponse(200, { ...upcoming, status: 'CANCELLED' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(fetchFn.mock.calls.filter(([url]) => String(url).endsWith('/cancel'))).toHaveLength(1)
    })
  })
})
