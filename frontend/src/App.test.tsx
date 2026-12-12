import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { admin, asha, jsonResponse, renderWithProviders } from './test/render'

const noEvents = () => vi.fn<typeof fetch>(async () => jsonResponse(200, []))

describe('App routes', () => {
  it('sends a logged-out visitor to the login page, whatever page they asked for', () => {
    renderWithProviders(<App />, { route: '/', fetchFn: noEvents() })

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('shows a logged-in user the events page inside the app layout', async () => {
    renderWithProviders(<App />, { route: '/', user: asha, fetchFn: noEvents() })

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('sends a logged-in user who opens the login page straight to the events', async () => {
    renderWithProviders(<App />, { route: '/login', user: asha, fetchFn: noEvents() })

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
  })

  it('sends an address that does not exist to the events page', async () => {
    renderWithProviders(<App />, { route: '/no/such/page', user: admin, fetchFn: noEvents() })

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
  })

  it('shows a logged-in user their bookings page at /bookings', async () => {
    renderWithProviders(<App />, { route: '/bookings', user: asha, fetchFn: noEvents() })

    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
  })

  it('shows an admin the event management page at /admin', async () => {
    renderWithProviders(<App />, { route: '/admin', user: admin, fetchFn: noEvents() })

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument()
  })

  it('sends a regular user who opens /admin to the events page', async () => {
    renderWithProviders(<App />, { route: '/admin', user: asha, fetchFn: noEvents() })

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument()
  })
})
