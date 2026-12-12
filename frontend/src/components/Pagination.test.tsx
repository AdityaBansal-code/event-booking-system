import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from './Pagination'

function setup(props: { page: number; pageSize?: number; total: number }) {
  const onPageChange = vi.fn()
  render(<Pagination pageSize={12} onPageChange={onPageChange} {...props} />)
  return { onPageChange, user: userEvent.setup() }
}

describe('Pagination', () => {
  it('shows which events are on this page and how many there are in total', () => {
    setup({ page: 2, total: 30 })

    expect(screen.getByText('Showing 13–24 of 30')).toBeInTheDocument()
  })

  it('ends the range at the total on the last page', () => {
    setup({ page: 3, total: 30 })

    expect(screen.getByText('Showing 25–30 of 30')).toBeInTheDocument()
  })

  it('renders nothing when everything fits on one page', () => {
    setup({ page: 1, total: 12 })

    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('renders nothing when there are no results', () => {
    setup({ page: 1, total: 0 })

    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('cannot go back from the first page', () => {
    setup({ page: 1, total: 30 })

    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled()
  })

  it('cannot go forward from the last page', () => {
    setup({ page: 3, total: 30 })

    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled()
  })

  it('asks for the next and previous page', async () => {
    const { onPageChange, user } = setup({ page: 2, total: 30 })

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await user.click(screen.getByRole('button', { name: 'Previous page' }))

    expect(onPageChange).toHaveBeenNthCalledWith(1, 3)
    expect(onPageChange).toHaveBeenNthCalledWith(2, 1)
  })

  it('tells screen readers which page is current', () => {
    setup({ page: 2, total: 30 })

    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
  })
})
