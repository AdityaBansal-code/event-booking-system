import type { ApiClient } from './client'
import type { Booking } from './types'

export function bookTickets(api: Pick<ApiClient, 'request'>, eventId: string, tickets: number): Promise<Booking> {
  return api.request<Booking>(`/api/events/${eventId}/book`, { method: 'POST', body: { tickets } })
}
