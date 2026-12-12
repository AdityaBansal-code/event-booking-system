import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { admin, asha, errorResponse, jsonResponse, renderWithProviders } from './test/render'

const rockNight = {
  id: 'e1',
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT',
  dateTime: '2099-09-01T18:00:00.000Z',
  ticketPrice: 499.5,
  seatsAvailable: 120,
}

const noEvents = () => vi.fn<typeof fetch>(async () => jsonResponse(200, []))

describe('App routes', () => {
  describe('for a visitor who is not logged in', () => {
    it('shows the landing page at the root, with ways to sign up and log in', () => {
      renderWithProviders(<App />, { route: '/', fetchFn: noEvents() })

      expect(screen.getByRole('heading', { level: 1, name: 'Find your next live experience' })).toBeInTheDocument()
      expect(screen.getAllByRole('link', { name: 'Create an account' }).length).toBeGreaterThan(0)
      expect(screen.getAllByRole('link', { name: 'Log in' }).length).toBeGreaterThan(0)
    })

    it.each(['/events', '/events/e1', '/bookings', '/admin'])('sends %s to the login page', (route) => {
      renderWithProviders(<App />, { route, fetchFn: noEvents() })

      expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    })

    it('does not fetch any events for the landing page', () => {
      const fetchFn = noEvents()

      renderWithProviders(<App />, { route: '/', fetchFn })

      expect(fetchFn).not.toHaveBeenCalled()
    })
  })

  describe('for a logged-in user', () => {
    it('shows the home page with the soonest events, inside the app layout', async () => {
      renderWithProviders(<App />, { route: '/', user: asha, fetchFn: vi.fn<typeof fetch>(async () => jsonResponse(200, [rockNight])) })

      expect(await screen.findByRole('heading', { level: 1, name: 'Hello, Asha' })).toBeInTheDocument()
      expect(await screen.findByRole('link', { name: 'Rock Night' })).toHaveAttribute('href', '/events/e1')
      expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    })

    it('shows all upcoming events at /events', async () => {
      renderWithProviders(<App />, { route: '/events', user: asha, fetchFn: noEvents() })

      expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
    })

    it('shows an event at /events/:id', async () => {
      renderWithProviders(<App />, { route: '/events/e1', user: asha, fetchFn: vi.fn<typeof fetch>(async () => jsonResponse(200, rockNight)) })

      expect(await screen.findByRole('heading', { level: 1, name: 'Rock Night' })).toBeInTheDocument()
    })

    it('says so for an event that does not exist', async () => {
      renderWithProviders(<App />, {
        route: '/events/nope',
        user: asha,
        fetchFn: vi.fn<typeof fetch>(async () => errorResponse(404, 'NOT_FOUND', 'Event not found')),
      })

      expect(await screen.findByText('Event not found')).toBeInTheDocument()
    })

    it('sends a user who opens the login page straight to the home page', async () => {
      renderWithProviders(<App />, { route: '/login', user: asha, fetchFn: noEvents() })

      expect(await screen.findByRole('heading', { level: 1, name: 'Hello, Asha' })).toBeInTheDocument()
    })

    it('sends an address that does not exist to the home page', async () => {
      renderWithProviders(<App />, { route: '/no/such/page', user: admin, fetchFn: noEvents() })

      expect(await screen.findByRole('heading', { level: 1, name: 'Hello, Administrator' })).toBeInTheDocument()
    })

    it('shows their bookings page at /bookings', async () => {
      renderWithProviders(<App />, { route: '/bookings', user: asha, fetchFn: noEvents() })

      expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
    })

    it('sends a regular user who opens /admin to the home page', async () => {
      renderWithProviders(<App />, { route: '/admin', user: asha, fetchFn: noEvents() })

      expect(await screen.findByRole('heading', { level: 1, name: 'Hello, Asha' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument()
    })
  })

  it('shows an admin the event management page at /admin', async () => {
    renderWithProviders(<App />, { route: '/admin', user: admin, fetchFn: noEvents() })

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument()
  })
})
