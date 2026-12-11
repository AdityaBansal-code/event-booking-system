import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { admin, asha, renderWithProviders } from '../test/render'
import { AppLayout } from './AppLayout'

function renderLayout(route: string, user: typeof asha) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<p>login screen</p>} />
      <Route element={<AppLayout />}>
        <Route path="/" element={<p>events content</p>} />
        <Route path="/bookings" element={<p>bookings content</p>} />
      </Route>
    </Routes>,
    { route, user },
  )
}

describe('AppLayout', () => {
  it('shows the page content together with the navigation', () => {
    renderLayout('/', asha)

    expect(screen.getByText('events content')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings')
  })

  it('shows who is logged in', () => {
    renderLayout('/', asha)

    expect(screen.getByText('Asha Rao')).toBeInTheDocument()
  })

  it('marks the page the user is on', () => {
    renderLayout('/bookings', asha)

    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current')
  })

  it('hides the Admin link from regular users', () => {
    renderLayout('/', asha)

    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
  })

  it('shows the Admin link to admins', () => {
    renderLayout('/', admin)

    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin')
  })

  it('logs out and returns to the login page', async () => {
    const { user } = renderLayout('/', asha)

    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByText('login screen')).toBeInTheDocument()
    expect(localStorage.getItem('event-booking.session')).toBeNull()
  })
})
