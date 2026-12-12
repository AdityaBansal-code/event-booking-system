import { screen, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { admin, asha, renderWithProviders } from '../test/render'
import { AppLayout } from './AppLayout'

function Where() {
  const location = useLocation()
  return <p>{`at ${location.pathname}${location.search}`}</p>
}

function renderLayout(route: string, user?: typeof asha) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<p>login screen</p>} />
      <Route element={<AppLayout />}>
        <Route path="/" element={<p>home content</p>} />
        <Route path="/events" element={<Where />} />
        <Route path="/bookings" element={<p>bookings content</p>} />
      </Route>
    </Routes>,
    { route, user },
  )
}

const mainNav = () => screen.getByRole('navigation', { name: 'Main' })

describe('AppLayout for a logged-in user', () => {
  it('shows the page content with the navigation and the footer', () => {
    renderLayout('/', asha)

    expect(screen.getByText('home content')).toBeInTheDocument()
    expect(within(mainNav()).getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events')
    expect(within(mainNav()).getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('links the logo to the home page', () => {
    renderLayout('/bookings', asha)

    expect(screen.getAllByRole('link', { name: 'Event Booking home' })[0]).toHaveAttribute('href', '/')
  })

  it('shows who is logged in', () => {
    renderLayout('/', asha)

    expect(screen.getByText('Asha Rao')).toBeInTheDocument()
  })

  it('marks the page the user is on', () => {
    renderLayout('/bookings', asha)

    expect(within(mainNav()).getByRole('link', { name: 'My bookings' })).toHaveAttribute('aria-current', 'page')
    expect(within(mainNav()).getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current')
  })

  it('hides the Admin link from regular users', () => {
    renderLayout('/', asha)

    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
  })

  it('shows the Admin link to admins', () => {
    renderLayout('/', admin)

    expect(within(mainNav()).getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin')
  })

  it('logs out and returns to the login page', async () => {
    const { user } = renderLayout('/', asha)

    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByText('login screen')).toBeInTheDocument()
    expect(localStorage.getItem('event-booking.session')).toBeNull()
  })
})

describe('AppLayout for a visitor who is not logged in', () => {
  it('offers log in and sign up instead of an account', () => {
    renderLayout('/')

    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register')
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
  })

  it('does not show the bookings link', () => {
    renderLayout('/')

    expect(screen.queryByRole('link', { name: 'My bookings' })).not.toBeInTheDocument()
  })
})

describe('AppLayout search', () => {
  it('opens the events page with what was typed', async () => {
    const { user } = renderLayout('/', asha)

    await user.type(screen.getAllByRole('searchbox', { name: 'Search events' })[0], 'jazz night{Enter}')

    expect(await screen.findByText('at /events?name=jazz%20night')).toBeInTheDocument()
  })

  it('opens the plain events page when nothing was typed', async () => {
    const { user } = renderLayout('/', asha)

    await user.type(screen.getAllByRole('searchbox', { name: 'Search events' })[0], '   {Enter}')

    expect(await screen.findByText('at /events')).toBeInTheDocument()
  })
})

describe('AppLayout mobile menu', () => {
  it('is closed at first and opens and closes with its button', async () => {
    const { user } = renderLayout('/', asha)
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(screen.getByRole('navigation', { name: 'Mobile' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Close menu' }))
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).not.toBeInTheDocument()
  })

  it('closes after a link is chosen', async () => {
    const { user } = renderLayout('/', asha)
    await user.click(screen.getByRole('button', { name: 'Open menu' }))

    await user.click(within(screen.getByRole('navigation', { name: 'Mobile' })).getByRole('link', { name: 'My bookings' }))

    expect(await screen.findByText('bookings content')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).not.toBeInTheDocument()
  })

  it('offers sign up and log in to a visitor who is not logged in', async () => {
    const { user } = renderLayout('/')

    await user.click(screen.getByRole('button', { name: 'Open menu' }))

    const menu = document.getElementById('mobile-menu')!
    expect(within(menu).getByRole('link', { name: 'Sign up' })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: 'Log in' })).toBeInTheDocument()
  })
})

describe('AppLayout scrolling', () => {
  it('starts every new page at the top', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const { user } = renderLayout('/', asha)
    scrollTo.mockClear()

    await user.click(within(mainNav()).getByRole('link', { name: 'My bookings' }))

    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    scrollTo.mockRestore()
  })
})
