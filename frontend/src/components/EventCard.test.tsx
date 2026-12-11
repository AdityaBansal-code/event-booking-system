import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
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

function renderCard(overrides: Partial<EventDetails> = {}, onBook = vi.fn()) {
  render(<EventCard event={{ ...rockNight, ...overrides }} now={NOW} onBook={onBook} />)
  return { onBook }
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

  it('lets the user book, passing the event on', async () => {
    const { onBook } = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'Book' }))

    expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }))
  })

  it('warns when only a few seats are left', () => {
    renderCard({ seatsAvailable: 3 })

    expect(screen.getByText('Only 3 left')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled()
  })

  it('does not warn at the threshold boundary of 11 seats', () => {
    renderCard({ seatsAvailable: 11 })

    expect(screen.getByText('11 left')).toBeInTheDocument()
  })

  it('disables booking and says so when the event is sold out', async () => {
    const { onBook } = renderCard({ seatsAvailable: 0 })

    const button = screen.getByRole('button', { name: 'Sold out' })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onBook).not.toHaveBeenCalled()
  })

  it('disables booking once the event has started', () => {
    renderCard({ dateTime: '2026-05-31T18:00:00.000Z' })

    expect(screen.getByRole('button', { name: 'Event started' })).toBeDisabled()
  })

  it('treats an event starting at this very moment as started', () => {
    renderCard({ dateTime: NOW.toISOString() })

    expect(screen.getByRole('button', { name: 'Event started' })).toBeDisabled()
  })

  it('says the event started, not that it is sold out, when both are true', () => {
    renderCard({ dateTime: '2026-05-31T18:00:00.000Z', seatsAvailable: 0 })

    expect(screen.getByRole('button', { name: 'Event started' })).toBeDisabled()
  })
})
