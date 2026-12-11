import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { EventFilters } from '../api/events'
import { EventFiltersForm } from './EventFiltersForm'

/** Holds the filters the way the page does, so typing is reflected back into the fields. */
function Harness({ initial = {}, onChange }: { initial?: EventFilters; onChange: (filters: EventFilters) => void }) {
  const [filters, setFilters] = useState<EventFilters>(initial)
  return (
    <EventFiltersForm
      value={filters}
      onChange={(next) => {
        setFilters(next)
        onChange(next)
      }}
    />
  )
}

function renderFilters(initial: EventFilters = {}) {
  const onChange = vi.fn()
  render(<Harness initial={initial} onChange={onChange} />)
  return { onChange, user: userEvent.setup() }
}

describe('EventFiltersForm', () => {
  it('shows the name and category filters first and keeps the rest tucked away', () => {
    renderFilters()

    expect(screen.getByLabelText('Event name')).toBeInTheDocument()
    expect(screen.getByLabelText('Category')).toBeInTheDocument()
    expect(screen.queryByLabelText('Venue')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More filters' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('reveals venue, dates and prices on request and can hide them again', async () => {
    const { user } = renderFilters()

    await user.click(screen.getByRole('button', { name: 'More filters' }))

    for (const label of ['Venue', 'From', 'To', 'Min price', 'Max price']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: 'Fewer filters' })).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Fewer filters' }))
    expect(screen.queryByLabelText('Venue')).not.toBeInTheDocument()
  })

  it('starts with the extra filters open when one of them is already in use', () => {
    renderFilters({ venue: 'Arena' })

    expect(screen.getByLabelText('Venue')).toHaveValue('Arena')
  })

  it('reports each change to the filters', async () => {
    const { user, onChange } = renderFilters()

    await user.type(screen.getByLabelText('Event name'), 'ro')

    expect(onChange).toHaveBeenLastCalledWith({ name: 'ro' })
  })

  it('offers every category plus "All categories", and reports the choice', async () => {
    const { user, onChange } = renderFilters()

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['All categories', 'Concert', 'Conference', 'Sports', 'Theatre', 'Other'])

    await user.selectOptions(screen.getByLabelText('Category'), 'Sports')
    expect(onChange).toHaveBeenLastCalledWith({ category: 'SPORTS' })
  })

  it('accepts dates and a price range in the extra filters', async () => {
    const { user, onChange } = renderFilters()
    await user.click(screen.getByRole('button', { name: 'More filters' }))

    await user.type(screen.getByLabelText('Min price'), '100')
    await user.type(screen.getByLabelText('Max price'), '500')
    await user.type(screen.getByLabelText('From'), '2099-09-01')

    expect(onChange).toHaveBeenLastCalledWith({ minPrice: '100', maxPrice: '500', fromDate: '2099-09-01' })
  })

  it('offers "Clear filters" only while something is filtered, and clears everything', async () => {
    const { user, onChange } = renderFilters()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Event name'), 'rock')
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    expect(onChange).toHaveBeenLastCalledWith({})
    expect(screen.getByLabelText('Event name')).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })

  it('does not count spaces alone as a filter', async () => {
    const { user } = renderFilters()

    await user.type(screen.getByLabelText('Event name'), '   ')

    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })
})
