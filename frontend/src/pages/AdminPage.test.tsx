import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { EventDetails } from '../api/types'
import { admin, errorResponse, jsonResponse, renderWithProviders } from '../test/render'
import { AdminPage } from './AdminPage'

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
const jazzEvening: EventDetails = { ...rockNight, id: 'e2', eventCode: 'JAZZ-1', name: 'Jazz Evening', seatsAvailable: 1 }

type Respond = (_url: string, init?: RequestInit) => Response | Promise<Response>

const SUMMARY = { upcomingEvents: 33, seatsAvailable: 12480, almostFull: 3, soldOut: 1 }

function renderAdmin(respond: Respond) {
  const fetchFn = vi.fn<typeof fetch>(async (input, init) =>
    String(input) === '/api/events/summary' ? jsonResponse(200, SUMMARY) : respond(String(input), init),
  )
  return { fetchFn, ...renderWithProviders(<AdminPage />, { user: admin, fetchFn }) }
}

const rowOf = (name: string) => screen.getByRole('listitem', { name })
const writes = (fetchFn: ReturnType<typeof renderAdmin>['fetchFn']) =>
  fetchFn.mock.calls
    .filter(([, init]) => init?.method && init.method !== 'GET')
    .map(([url, init]) => ({ url: String(url), method: init!.method, body: init!.body ? JSON.parse(String(init!.body)) : undefined }))

const listOf = (events: EventDetails[]) => (_url: string, init?: RequestInit) =>
  !init?.method || init.method === 'GET' ? jsonResponse(200, events) : jsonResponse(200, events[0])

const summaryCalls = (fetchFn: ReturnType<typeof renderAdmin>['fetchFn']) =>
  fetchFn.mock.calls.filter(([url]) => String(url) === '/api/events/summary')

describe('AdminPage overview and search', () => {
  it('shows the overview figures above the list', async () => {
    renderAdmin(listOf([rockNight]))

    const overview = within(await screen.findByRole('group', { name: 'Overview' }))
    expect(await overview.findByText('12,480')).toBeInTheDocument()
    expect(overview.getByText('Sold out').nextSibling).toHaveTextContent('1')
  })

  it('refreshes the overview after the list changes', async () => {
    const { user, fetchFn } = renderAdmin(listOf([rockNight]))
    await screen.findByRole('listitem', { name: 'Rock Night' })
    await user.click(screen.getByRole('button', { name: 'Delete Rock Night' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete event' }))

    await waitFor(() => expect(summaryCalls(fetchFn)).toHaveLength(2))
  })

  it('searches the events by name', async () => {
    const { user, fetchFn } = renderAdmin((url) =>
      url.includes('/search') ? jsonResponse(200, [jazzEvening]) : jsonResponse(200, [rockNight, jazzEvening]),
    )
    await screen.findByRole('listitem', { name: 'Rock Night' })

    await user.type(screen.getByLabelText('Event name'), 'jazz')

    await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Rock Night' })).not.toBeInTheDocument())
    expect(screen.getByRole('listitem', { name: 'Jazz Evening' })).toBeInTheDocument()
    expect(fetchFn.mock.calls.map(([url]) => String(url))).toContain('/api/events/search?name=jazz&page=1&pageSize=12')
  })

  it('says nothing matched, and clears the search on request', async () => {
    const { user } = renderAdmin((url) =>
      url.includes('/search') ? jsonResponse(200, []) : jsonResponse(200, [rockNight]),
    )
    await screen.findByRole('listitem', { name: 'Rock Night' })

    await user.type(screen.getByLabelText('Event name'), 'nothing')
    expect(await screen.findByText('No events match your filters')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])

    expect(await screen.findByRole('listitem', { name: 'Rock Night' })).toBeInTheDocument()
  })
})

describe('AdminPage', () => {
  it('shows a loading indicator and then every event with its code, date, price and seats', async () => {
    renderAdmin(listOf([rockNight, jazzEvening]))

    expect(screen.getByRole('status', { name: 'Loading events' })).toBeInTheDocument()

    const row = await waitFor(() => rowOf('Rock Night'))
    expect(within(row).getByText('ROCK-1')).toBeInTheDocument()
    expect(within(row).getByText('₹499.50')).toBeInTheDocument()
    expect(within(row).getByText('120 seats')).toBeInTheDocument()
    expect(within(rowOf('Jazz Evening')).getByText('1 seat')).toBeInTheDocument()
  })

  it('shows an empty state and an error with a way to retry', async () => {
    let attempts = 0
    const { user } = renderAdmin(() =>
      ++attempts === 1 ? errorResponse(500, 'INTERNAL_ERROR', 'Something went wrong') : jsonResponse(200, []),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('No upcoming events')).toBeInTheDocument()
  })

  describe('creating an event', () => {
    async function openCreateDialog(respond: Respond = listOf([])) {
      const rendered = renderAdmin(respond)
      await screen.findByText('No upcoming events')
      await rendered.user.click(screen.getByRole('button', { name: 'New event' }))
      return { ...rendered, dialog: screen.getByRole('dialog', { name: 'New event' }) }
    }

    async function fillValidEvent(
      user: ReturnType<typeof renderAdmin>['user'],
      dialog: HTMLElement,
    ) {
      await user.type(within(dialog).getByLabelText('Event code'), 'ROCK-1')
      await user.type(within(dialog).getByLabelText('Name'), 'Rock Night')
      await user.type(within(dialog).getByLabelText('Venue'), 'City Arena')
      await user.selectOptions(within(dialog).getByLabelText('Category'), 'CONCERT')
      fireEvent.change(within(dialog).getByLabelText('Date and time'), { target: { value: '2099-09-01T18:00' } })
      await user.type(within(dialog).getByLabelText('Ticket price'), '499.50')
      await user.type(within(dialog).getByLabelText('Seats'), '120')
    }

    it('sends the event to the server, closes the dialog and reloads the list', async () => {
      let created = false
      const { user, dialog, fetchFn } = await openCreateDialog((_url, init) => {
        if (init?.method === 'POST') {
          created = true
          return jsonResponse(201, rockNight)
        }
        return jsonResponse(200, created ? [rockNight] : [])
      })

      await fillValidEvent(user, dialog)
      await user.click(within(dialog).getByRole('button', { name: 'Create event' }))

      expect(await screen.findByRole('listitem', { name: 'Rock Night' })).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(await screen.findByText('Event created')).toBeInTheDocument()
      expect(writes(fetchFn)).toEqual([
        {
          url: '/api/events',
          method: 'POST',
          body: {
            eventCode: 'ROCK-1',
            name: 'Rock Night',
            venue: 'City Arena',
            category: 'CONCERT',
            dateTime: '2099-09-01T18:00:00.000Z',
            ticketPrice: 499.5,
            seatsAvailable: 120,
          },
        },
      ])
    })

    it('does not send anything until every field is filled in correctly', async () => {
      const { user, dialog, fetchFn } = await openCreateDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Create event' }))

      expect(within(dialog).getAllByText('Required').length).toBeGreaterThanOrEqual(5)
      await user.type(within(dialog).getByLabelText('Ticket price'), '-5')
      await user.type(within(dialog).getByLabelText('Seats'), '2.5')
      await user.click(within(dialog).getByRole('button', { name: 'Create event' }))

      expect(within(dialog).getByText('Enter a price of 0 or more')).toBeInTheDocument()
      expect(within(dialog).getByText('Enter a whole number, 0 or more')).toBeInTheDocument()
      expect(writes(fetchFn)).toEqual([])
    })

    it('keeps the dialog open and shows the reason when the server refuses, such as a duplicate code', async () => {
      const { user, dialog } = await openCreateDialog((_url, init) =>
        init?.method === 'POST'
          ? errorResponse(409, 'DUPLICATE_EVENT_CODE', 'Event code ROCK-1 is already in use')
          : jsonResponse(200, []),
      )

      await fillValidEvent(user, dialog)
      await user.click(within(dialog).getByRole('button', { name: 'Create event' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Event code ROCK-1 is already in use')
      expect(within(dialog).getByLabelText('Name')).toHaveValue('Rock Night')
    })
  })

  describe('editing an event', () => {
    async function openEditDialog(respond: Respond = listOf([rockNight])) {
      const rendered = renderAdmin(respond)
      await rendered.user.click(await screen.findByRole('button', { name: 'Edit Rock Night' }))
      return { ...rendered, dialog: screen.getByRole('dialog', { name: 'Edit event' }) }
    }

    it('starts from the current details, without a seats field, and cannot save until something changes', async () => {
      const { dialog } = await openEditDialog()

      expect(within(dialog).getByLabelText('Event code')).toHaveValue('ROCK-1')
      expect(within(dialog).getByLabelText('Date and time')).toHaveValue('2099-09-01T18:00')
      expect(within(dialog).getByLabelText('Ticket price')).toHaveValue(499.5)
      expect(within(dialog).queryByLabelText('Seats')).not.toBeInTheDocument()
      expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeDisabled()
    })

    it('sends only the fields that changed and then reloads the list', async () => {
      const { user, dialog, fetchFn } = await openEditDialog()

      await user.clear(within(dialog).getByLabelText('Ticket price'))
      await user.type(within(dialog).getByLabelText('Ticket price'), '650')
      await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(writes(fetchFn)).toEqual([{ url: '/api/events/e1', method: 'PUT', body: { ticketPrice: 650 } }])
      expect(await screen.findByText('Changes saved')).toBeInTheDocument()
      expect(fetchFn.mock.calls.filter(([url, init]) => String(url).startsWith('/api/events?') && (init?.method ?? 'GET') === 'GET')).toHaveLength(2)
    })

    it('shows the reason when the server refuses the change', async () => {
      const { user, dialog } = await openEditDialog((_url, init) =>
        init?.method === 'PUT'
          ? errorResponse(409, 'DUPLICATE_EVENT_CODE', 'Event code JAZZ-1 is already in use')
          : jsonResponse(200, [rockNight]),
      )

      await user.clear(within(dialog).getByLabelText('Event code'))
      await user.type(within(dialog).getByLabelText('Event code'), 'JAZZ-1')
      await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Event code JAZZ-1 is already in use')
    })
  })

  describe('adding seats', () => {
    async function openSeatsDialog(respond: Respond = listOf([rockNight])) {
      const rendered = renderAdmin(respond)
      await rendered.user.click(await screen.findByRole('button', { name: 'Add seats to Rock Night' }))
      return { ...rendered, dialog: screen.getByRole('dialog', { name: 'Add seats' }) }
    }

    it('adds the seats and reloads the list', async () => {
      const { user, dialog, fetchFn } = await openSeatsDialog()

      await user.type(within(dialog).getByLabelText('Seats to add'), '50')
      await user.click(within(dialog).getByRole('button', { name: 'Add seats' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(writes(fetchFn)).toEqual([{ url: '/api/events/e1/add-seats', method: 'POST', body: { seats: 50 } }])
      expect(await screen.findByText('Seats added')).toBeInTheDocument()
    })

    it.each(['', '0', '2.5', '-3'])('refuses "%s" without asking the server', async (typed) => {
      const { user, dialog, fetchFn } = await openSeatsDialog()

      if (typed) await user.type(within(dialog).getByLabelText('Seats to add'), typed)
      await user.click(within(dialog).getByRole('button', { name: 'Add seats' }))

      expect(within(dialog).getByText('Enter a whole number, 1 or more')).toBeInTheDocument()
      expect(writes(fetchFn)).toEqual([])
    })
  })

  describe('deleting an event', () => {
    async function openDeleteDialog(respond: Respond = listOf([rockNight])) {
      const rendered = renderAdmin(respond)
      await rendered.user.click(await screen.findByRole('button', { name: 'Delete Rock Night' }))
      return { ...rendered, dialog: screen.getByRole('dialog', { name: 'Delete event' }) }
    }

    it('names the event and deletes nothing if the admin keeps it', async () => {
      const { user, dialog, fetchFn } = await openDeleteDialog()

      expect(within(dialog).getByText('Rock Night')).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Keep event' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(writes(fetchFn)).toEqual([])
    })

    it('deletes the event once confirmed and reloads the list', async () => {
      let deleted = false
      const { user, dialog, fetchFn } = await openDeleteDialog((_url, init) => {
        if (init?.method === 'DELETE') {
          deleted = true
          return new Response(null, { status: 204 })
        }
        return jsonResponse(200, deleted ? [] : [rockNight])
      })

      await user.click(within(dialog).getByRole('button', { name: 'Delete event' }))

      expect(await screen.findByText('No upcoming events')).toBeInTheDocument()
      expect(writes(fetchFn)).toEqual([{ url: '/api/events/e1', method: 'DELETE', body: undefined }])
      expect(await screen.findByText('Event deleted')).toBeInTheDocument()
    })

    it('shows the reason when the event has confirmed bookings', async () => {
      const { user, dialog } = await openDeleteDialog((_url, init) =>
        init?.method === 'DELETE'
          ? errorResponse(409, 'EVENT_HAS_BOOKINGS', 'This event has confirmed bookings and cannot be deleted')
          : jsonResponse(200, [rockNight]),
      )

      await user.click(within(dialog).getByRole('button', { name: 'Delete event' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('has confirmed bookings')
      expect(screen.getByRole('listitem', { name: 'Rock Night' })).toBeInTheDocument()
    })
  })
})
