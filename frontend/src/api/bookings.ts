import type { ApiClient } from './client'
import type { Booking, BookingWithEvent } from './types'

type Api = Pick<ApiClient, 'request'>

export function bookTickets(api: Api, eventId: string, tickets: number): Promise<Booking> {
  return api.request<Booking>(`/api/events/${eventId}/book`, { method: 'POST', body: { tickets } })
}

export function listMyBookings(api: Api): Promise<BookingWithEvent[]> {
  return api.request<BookingWithEvent[]>('/api/bookings/me')
}

export function cancelBooking(api: Api, bookingId: string): Promise<Booking> {
  return api.request<Booking>(`/api/bookings/${bookingId}/cancel`, { method: 'POST' })
}
