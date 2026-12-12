import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { EventDetails } from '../api/types'
import { EventCard } from './EventCard'

const NOW = new Date('2026-06-01T10:00:00Z')

const rockNight: EventDetails = {
  id: 'e1',
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT',
  dateTime: '2099-09-01T18:00:00.000Z',
  ticketPrice: 499.5,
  seatsAvailable: 120,
}

function renderCard(overrides: Partial<EventDetails> = {}) {
  render(
    <MemoryRouter>
      <EventCard event={{ ...rockNight, ...overrides }} now={NOW} />
    </MemoryRouter>,
  )
}

describe('EventCard', () => {
  it('shows the name, venue, category, date, time, price and seats left', () => {
    renderCard()

    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument()
    expect(screen.getByText('City Arena')).toBeInTheDocument()
    expect(screen.getByText('Concert')).toBeInTheDocument()
    expect(screen.getByText('Tue, 1 Sept 2099')).toBeInTheDocument()
    expect(screen.getByText('₹499.50')).toBeInTheDocument()
    expect(screen.getByText('120 left')).toBeInTheDocument()
  })

  it('links to the event page', () => {
    renderCard()

    expect(screen.getByRole('link', { name: 'Rock Night' })).toHaveAttribute('href', '/events/e1')
  })

  it('shows a photograph that belongs to the event category, hidden from screen readers', () => {
    renderCard()

    const photograph = document.querySelector('img')!
    expect(photograph.getAttribute('src')).toMatch(/^\/images\/events\/concert-\d\.jpg$/)
    expect(photograph).toHaveAttribute('alt', '')
  })

  it('warns when only a few seats are left', () => {
    renderCard({ seatsAvailable: 3 })

    expect(screen.getByText('Only 3 left')).toBeInTheDocument()
  })

  it('does not warn at the threshold boundary of 11 seats', () => {
    renderCard({ seatsAvailable: 11 })

    expect(screen.getByText('11 left')).toBeInTheDocument()
  })

  it('says sold out, and shows no seat count, when no seats are left', () => {
    renderCard({ seatsAvailable: 0 })

    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.queryByText(/left/)).not.toBeInTheDocument()
  })

  it('says the event started once it has, even when seats remain', () => {
    renderCard({ dateTime: '2026-06-01T09:00:00.000Z' })

    expect(screen.getByText('Event started')).toBeInTheDocument()
    expect(screen.queryByText(/left/)).not.toBeInTheDocument()
  })

  it('treats an event starting at this very moment as started', () => {
    renderCard({ dateTime: NOW.toISOString() })

    expect(screen.getByText('Event started')).toBeInTheDocument()
  })

  it('says the event started, not that it is sold out, when both are true', () => {
    renderCard({ dateTime: '2026-06-01T09:00:00.000Z', seatsAvailable: 0 })

    expect(screen.getByText('Event started')).toBeInTheDocument()
    expect(screen.queryByText('Sold out')).not.toBeInTheDocument()
  })
})
