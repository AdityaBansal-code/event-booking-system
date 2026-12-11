export type Role = 'USER' | 'ADMIN'

export interface User {
  id: string
  name: string
  email: string
  role: Role
}

export interface LoginResponse {
  token: string
  user: User
}

export const EVENT_CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER'] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  CONCERT: 'Concert',
  CONFERENCE: 'Conference',
  SPORTS: 'Sports',
  THEATRE: 'Theatre',
  OTHER: 'Other',
}

export interface EventDetails {
  id: string
  eventCode: string
  name: string
  venue: string
  category: EventCategory
  /** ISO 8601 date and time in UTC. */
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED'

export interface Booking {
  id: string
  userId: string
  eventId: string
  tickets: number
  /** The ticket price at the moment of booking; later price changes never alter it. */
  unitPrice: number
  totalPrice: number
  status: BookingStatus
  bookedAt: string
  cancelledAt: string | null
}

/** A booking as returned by "my bookings": with a summary of the event it is for. */
export interface BookingWithEvent extends Booking {
  event: Pick<EventDetails, 'id' | 'eventCode' | 'name' | 'venue' | 'category' | 'dateTime'>
}
