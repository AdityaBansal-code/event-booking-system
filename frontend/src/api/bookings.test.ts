import { describe, expect, it, vi } from 'vitest'
import { bookTickets, cancelBooking, listMyBookings } from './bookings'
import type { Booking } from './types'

describe('bookTickets', () => {
  it('asks the server to book the tickets for the event and returns the booking', async () => {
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
    const api = { request: vi.fn().mockResolvedValue(booking) }

    const result = await bookTickets(api, 'e1', 2)

    expect(api.request).toHaveBeenCalledWith('/api/events/e1/book', { method: 'POST', body: { tickets: 2 } })
    expect(result).toEqual(booking)
  })
})

describe('listMyBookings', () => {
  it('fetches the logged-in user\'s bookings', async () => {
    const api = { request: vi.fn().mockResolvedValue([]) }

    await expect(listMyBookings(api)).resolves.toEqual([])

    expect(api.request).toHaveBeenCalledWith('/api/bookings/me')
  })
})

describe('cancelBooking', () => {
  it('asks the server to cancel the booking and returns it', async () => {
    const cancelled = { id: 'b1', status: 'CANCELLED' }
    const api = { request: vi.fn().mockResolvedValue(cancelled) }

    await expect(cancelBooking(api, 'b1')).resolves.toEqual(cancelled)

    expect(api.request).toHaveBeenCalledWith('/api/bookings/b1/cancel', { method: 'POST' })
  })
})
