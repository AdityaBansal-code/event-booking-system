import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Booking, EventDetails } from '../api/types'
import { asha, errorResponse, jsonResponse, renderWithProviders } from '../test/render'
import { BookingDialog } from './BookingDialog'

const rockNight: EventDetails = {
  id: 'e1',
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'CONCERT',
  dateTime: '2099-09-01T18:00:00.000Z',
  ticketPrice: 499.5,
  seatsAvailable: 5,
}

const confirmedBooking: Booking = {
  id: 'b1',
  userId: 'u1',
  eventId: 'e1',
  tickets: 2,
  unitPrice: 499.5,
  totalPrice: 999,
  status: 'CONFIRMED',
  bookedAt: '2026-06-01T10:00:00.000Z',
  cancelledAt: null,
}

function renderDialog(fetchFn: typeof fetch, event: EventDetails = rockNight) {
  const callbacks = { onClose: vi.fn(), onBooked: vi.fn(), onEventChanged: vi.fn() }
  const view = renderWithProviders(
    <BookingDialog event={event} {...callbacks} />,
    { user: asha, fetchFn },
  )
  return { ...callbacks, ...view }
}

const bookingSucceeds = () => vi.fn<typeof fetch>(async () => jsonResponse(201, confirmedBooking))

describe('BookingDialog', () => {
  it('shows the event, one ticket by default and the price for it', () => {
    renderDialog(bookingSucceeds())

    expect(screen.getByRole('dialog', { name: 'Book tickets' })).toBeInTheDocument()
    expect(screen.getByText('Rock Night')).toBeInTheDocument()
    expect(screen.getByLabelText('Tickets')).toHaveValue(1)
    expect(screen.getByTestId('booking-total')).toHaveTextContent('₹499.50')
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeEnabled()
  })

  it('puts the cursor in the ticket field so the number can be typed straight away', () => {
    renderDialog(bookingSucceeds())

    expect(screen.getByLabelText('Tickets')).toHaveFocus()
  })

  it('updates the total as the number of tickets changes', async () => {
    const { user } = renderDialog(bookingSucceeds())

    await user.clear(screen.getByLabelText('Tickets'))
    await user.type(screen.getByLabelText('Tickets'), '3')

    expect(screen.getByTestId('booking-total')).toHaveTextContent('₹1,498.50')
    expect(screen.getByText('3 × ₹499.50')).toBeInTheDocument()
  })

  it('has buttons to add and remove a ticket that stop at 1 and at the seats left', async () => {
    const { user } = renderDialog(bookingSucceeds(), { ...rockNight, seatsAvailable: 2 })

    expect(screen.getByRole('button', { name: 'Fewer tickets' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'More tickets' }))
    expect(screen.getByLabelText('Tickets')).toHaveValue(2)
    expect(screen.getByRole('button', { name: 'More tickets' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Fewer tickets' }))
    expect(screen.getByLabelText('Tickets')).toHaveValue(1)
  })

  it.each([
    ['nothing', '', 'Enter the number of tickets'],
    ['zero', '0', 'Tickets must be a whole number, 1 or more'],
    ['a fraction', '1.5', 'Tickets must be a whole number, 1 or more'],
    ['more than the seats left', '6', 'Only 5 seats are left'],
  ])('blocks booking and explains why when the number is %s', async (_description, typed, message) => {
    const { user } = renderDialog(bookingSucceeds())

    await user.clear(screen.getByLabelText('Tickets'))
    if (typed) await user.type(screen.getByLabelText('Tickets'), typed)

    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeDisabled()
  })

  it('says "1 seat is left" in the singular', async () => {
    const { user } = renderDialog(bookingSucceeds(), { ...rockNight, seatsAvailable: 1 })

    await user.clear(screen.getByLabelText('Tickets'))
    await user.type(screen.getByLabelText('Tickets'), '2')

    expect(screen.getByText('Only 1 seat is left')).toBeInTheDocument()
  })

  it('books the chosen number of tickets and then confirms what was booked', async () => {
    const fetchFn = bookingSucceeds()
    const { user, onBooked } = renderDialog(fetchFn)
    await user.clear(screen.getByLabelText('Tickets'))
    await user.type(screen.getByLabelText('Tickets'), '2')

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByRole('heading', { name: 'Booking confirmed' })).toBeInTheDocument()
    expect(fetchFn).toHaveBeenCalledWith('/api/events/e1/book', expect.objectContaining({ method: 'POST' }))
    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({ tickets: 2 })
    expect(screen.getByText('2 tickets for Rock Night')).toBeInTheDocument()
    expect(screen.getByText('Total ₹999.00')).toBeInTheDocument()
    expect(onBooked).toHaveBeenCalledWith(confirmedBooking)
  })

  it('offers a way to see the booking, and to close', async () => {
    const { user, onClose } = renderDialog(bookingSucceeds())
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))
    await screen.findByRole('heading', { name: 'Booking confirmed' })

    expect(screen.getByRole('link', { name: 'View my bookings' })).toHaveAttribute('href', '/bookings')
    await user.click(screen.getByRole('button', { name: 'Done' }))

    expect(onClose).toHaveBeenCalled()
  })

  it("shows the server's reason when booking fails, and asks the page to refresh the event", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () =>
      errorResponse(400, 'TICKETS_EXCEED_AVAILABLE', 'Only 1 seat is available'),
    )
    const { user, onEventChanged, onBooked } = renderDialog(fetchFn)

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat is available')
    expect(onEventChanged).toHaveBeenCalledTimes(1)
    expect(onBooked).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeEnabled()
  })

  it('does not refresh the event for a failure that has nothing to do with the event, like a lost connection', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })
    const { user, onEventChanged } = renderDialog(fetchFn)

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
    expect(onEventChanged).not.toHaveBeenCalled()
  })

  it('shows progress and blocks a second booking and closing while the request runs', async () => {
    let finish: (response: Response) => void = () => undefined
    const fetchFn = vi.fn<typeof fetch>(() => new Promise<Response>((resolve) => (finish = resolve)))
    const { user, onClose } = renderDialog(fetchFn)

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    const busyButton = await screen.findByRole('button', { name: 'Booking…' })
    expect(busyButton).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    expect(fetchFn).toHaveBeenCalledTimes(1)

    finish(jsonResponse(201, confirmedBooking))
    expect(await screen.findByRole('heading', { name: 'Booking confirmed' })).toBeInTheDocument()
  })

  it('can be cancelled before booking', async () => {
    const { user, onClose } = renderDialog(bookingSucceeds())

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalled()
  })
})
