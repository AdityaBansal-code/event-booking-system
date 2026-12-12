import { screen, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { LandingPage } from './LandingPage'

function Where() {
  const location = useLocation()
  return <p>{`at ${location.pathname}${location.search}`}</p>
}

function renderLanding() {
  const fetchFn = vi.fn<typeof fetch>()
  const view = renderWithProviders(
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/events" element={<Where />} />
    </Routes>,
    { fetchFn },
  )
  return { fetchFn, ...view }
}

describe('LandingPage', () => {
  it('has a headline and the ways in: create an account and log in', () => {
    renderLanding()

    expect(screen.getByRole('heading', { level: 1, name: 'Find your next live experience' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
  })

  it('shows a tile for each category and the three steps', () => {
    renderLanding()

    const tiles = within(screen.getByRole('region', { name: 'Browse by category' }))
    expect(tiles.getAllByRole('link')).toHaveLength(5)
    const steps = within(screen.getByRole('region', { name: 'How it works' }))
    expect(steps.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Browse', 'Book', 'Manage'])
  })

  it('asks the server for nothing, because events are only shown after logging in', () => {
    const { fetchFn } = renderLanding()

    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('sends a search to the events page, which asks the visitor to log in first', async () => {
    const { user } = renderLanding()

    await user.type(screen.getByRole('searchbox', { name: 'Event name' }), 'rock{Enter}')

    expect(await screen.findByText('at /events?name=rock')).toBeInTheDocument()
  })
})
