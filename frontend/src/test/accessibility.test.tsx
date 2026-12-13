import { screen } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import type { BookingWithEvent, EventDetails } from '../api/types'
import App from '../App'
import { admin, asha, jsonResponse, renderWithProviders } from './render'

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

const booking: BookingWithEvent = {
  id: 'b1',
  userId: 'u1',
  eventId: 'e1',
  tickets: 2,
  unitPrice: 499.5,
  totalPrice: 999,
  status: 'CONFIRMED',
  bookedAt: '2026-06-01T10:00:00.000Z',
  cancelledAt: null,
  event: rockNight,
}

/** Answers every API call the pages make with one upcoming event and one booking. */
const fetchFn = vi.fn<typeof fetch>(async (input) => {
  const url = String(input)
  if (url.startsWith('/api/bookings/me')) return jsonResponse(200, [booking])
  if (url.startsWith('/api/events/summary')) {
    return jsonResponse(200, { upcomingEvents: 1, seatsAvailable: 5, almostFull: 1, soldOut: 0 })
  }
  if (url.startsWith('/api/events/e1')) return jsonResponse(200, rockNight)
  const response = jsonResponse(200, [rockNight])
  response.headers.set('X-Total-Count', '1')
  return response
})

/**
 * Runs axe, the accessibility checker browsers' audits use, over the whole page. jsdom draws nothing,
 * so colour contrast is checked separately (see contrast.test.ts); everything else (names, labels,
 * roles, landmarks, heading order, ARIA) is checked here.
 */
async function violations() {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  return result.violations.map((violation) => ({
    rule: violation.id,
    help: violation.help,
    where: violation.nodes.map((node) => node.target.join(' ')),
  }))
}

describe('Accessibility', () => {
  it.each([
    ['the landing page', '/', undefined, 'Browse by category'],
    ['the login page', '/login', undefined, 'Log in'],
    ['the register page', '/register', undefined, 'Create account'],
    ['the home page', '/', asha, 'Rock Night'],
    ['the events page', '/events', asha, 'Rock Night'],
    ['an event page', '/events/e1', asha, 'Get tickets'],
    ['my bookings', '/bookings', asha, 'Rock Night'],
    ['the admin page', '/admin', admin, 'Rock Night'],
  ] as const)('%s has no accessibility problems', async (_page, route, user, loadedText) => {
    renderWithProviders(<App />, { route, user, fetchFn })
    await screen.findAllByText(loadedText)

    expect(await violations()).toEqual([])
  })
})
