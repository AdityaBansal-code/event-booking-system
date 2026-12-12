import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SummaryStrip } from './SummaryStrip'

const summary = { upcomingEvents: 33, seatsAvailable: 12480, almostFull: 3, soldOut: 1 }

describe('SummaryStrip', () => {
  it('shows the four figures with their names', () => {
    render(<SummaryStrip summary={summary} />)

    const overview = within(screen.getByRole('group', { name: 'Overview' }))
    expect(overview.getByText('Upcoming events').nextSibling).toHaveTextContent('33')
    expect(overview.getByText('Seats available').nextSibling).toHaveTextContent('12,480')
    expect(overview.getByText('Almost full').nextSibling).toHaveTextContent('3')
    expect(overview.getByText('Sold out').nextSibling).toHaveTextContent('1')
  })

  it('shows zeros as zeros, not as blanks', () => {
    render(<SummaryStrip summary={{ upcomingEvents: 0, seatsAvailable: 0, almostFull: 0, soldOut: 0 }} />)

    expect(screen.getByText('Sold out').nextSibling).toHaveTextContent('0')
  })

  it('shows placeholders, with no wrong numbers, until the figures arrive', () => {
    render(<SummaryStrip summary={null} />)

    expect(screen.getByText('Upcoming events').nextSibling).toHaveTextContent('—')
  })
})
