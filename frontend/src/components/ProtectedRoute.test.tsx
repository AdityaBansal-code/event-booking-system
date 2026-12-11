import { screen } from '@testing-library/react'
import { Route, Routes, type InitialEntry } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { admin, asha, renderWithProviders } from '../test/render'
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute'

function renderRoutes(route: InitialEntry, user?: typeof asha) {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<p>home screen</p>} />
      <Route path="/login" element={<p>login screen</p>} />
      <Route element={<ProtectedRoute />}>
        <Route path="/bookings" element={<p>bookings screen</p>} />
      </Route>
      <Route element={<ProtectedRoute requireAdmin />}>
        <Route path="/admin" element={<p>admin screen</p>} />
      </Route>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/register" element={<p>register screen</p>} />
      </Route>
    </Routes>,
    { route, user },
  )
}

describe('ProtectedRoute', () => {
  it('sends a logged-out visitor to the login page', () => {
    renderRoutes('/bookings')

    expect(screen.getByText('login screen')).toBeInTheDocument()
    expect(screen.queryByText('bookings screen')).not.toBeInTheDocument()
  })

  it('shows the page to a logged-in user', () => {
    renderRoutes('/bookings', asha)

    expect(screen.getByText('bookings screen')).toBeInTheDocument()
  })

  it('keeps regular users out of admin pages and sends them home', () => {
    renderRoutes('/admin', asha)

    expect(screen.getByText('home screen')).toBeInTheDocument()
    expect(screen.queryByText('admin screen')).not.toBeInTheDocument()
  })

  it('lets an admin into admin pages', () => {
    renderRoutes('/admin', admin)

    expect(screen.getByText('admin screen')).toBeInTheDocument()
  })

  it('sends a logged-out visitor to login, not home, when they ask for an admin page', () => {
    renderRoutes('/admin')

    expect(screen.getByText('login screen')).toBeInTheDocument()
  })
})

describe('PublicOnlyRoute', () => {
  it('shows pages such as register to a logged-out visitor', () => {
    renderRoutes('/register')

    expect(screen.getByText('register screen')).toBeInTheDocument()
  })

  it('sends a logged-in user home instead of showing register or login again', () => {
    renderRoutes('/register', asha)

    expect(screen.getByText('home screen')).toBeInTheDocument()
  })

  it('sends a user who has just logged in to the page they originally asked for', () => {
    renderRoutes({ pathname: '/register', state: { from: { pathname: '/bookings' } } }, asha)

    expect(screen.getByText('bookings screen')).toBeInTheDocument()
  })
})
