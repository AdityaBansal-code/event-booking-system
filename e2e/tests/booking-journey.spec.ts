import { expect, test, type Page } from '@playwright/test'
import { ADMIN } from '../playwright.config'

/** A date-time-local value 30 days ahead, as the admin's event form expects it. */
function inThirtyDays(): string {
  const date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T19:30`
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByText('You are logged in')).toBeVisible()
}

async function logOut(page: Page) {
  await page.getByRole('button', { name: 'Log out' }).first().click()
  await expect(page).toHaveURL(/\/login|\/$/)
}

test('an admin adds an event, then a user books tickets and cancels them', async ({ page }) => {
  const runId = Date.now().toString(36).toUpperCase()
  const eventName = `Jazz Evening ${runId}`

  await test.step('the admin creates an event with 5 seats at 250', async () => {
    await logIn(page, ADMIN.email, ADMIN.password)
    await page.goto('/admin')
    await page.getByRole('button', { name: 'New event' }).click()
    const form = page.getByRole('dialog', { name: 'New event' })
    await form.getByLabel('Event code').fill(`JAZZ-${runId}`)
    await form.getByLabel('Category').selectOption('CONCERT')
    await form.getByLabel('Name').fill(eventName)
    await form.getByLabel('Venue').fill('Blue Room')
    await form.getByLabel('Date and time').fill(inThirtyDays())
    await form.getByLabel('Ticket price').fill('250')
    await form.getByLabel('Seats').fill('5')
    await form.getByRole('button', { name: 'Create event' }).click()
    await expect(page.getByText('Event created')).toBeVisible()
    await logOut(page)
  })

  await test.step('a new user registers', async () => {
    await page.goto('/register')
    await page.getByLabel('Name').fill('Meera Iyer')
    await page.getByLabel('Email').fill(`meera.${runId.toLowerCase()}@example.com`)
    await page.getByLabel('Password', { exact: true }).fill('meera-password')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Your account is ready')).toBeVisible()
  })

  await test.step('they find the event and book 2 tickets', async () => {
    await page.goto('/events')
    await page.getByLabel('Event name').fill(runId)
    const card = page.getByRole('article').filter({ hasText: eventName })
    await expect(card).toHaveCount(1)
    await card.getByRole('button', { name: 'Book' }).click()

    await expect(page.getByRole('heading', { name: 'Get tickets' })).toBeVisible()
    await page.getByRole('button', { name: 'More tickets' }).click()
    await expect(page.getByTestId('booking-total')).toContainText('500')
    await page.getByRole('button', { name: 'Confirm booking' }).click()

    await expect(page.getByRole('heading', { name: 'Booking confirmed' })).toBeVisible()
    await expect(page.getByText('3 seats left')).toBeVisible()
  })

  await test.step('they cancel it from My Bookings, and the seats come back', async () => {
    await page.getByRole('link', { name: 'View my bookings' }).click()
    const booking = page.getByRole('listitem', { name: eventName })
    await expect(booking).toContainText('Confirmed')
    await booking.getByRole('button', { name: 'Cancel booking' }).click()
    await page.getByRole('dialog', { name: 'Cancel booking' }).getByRole('button', { name: 'Cancel booking' }).click()

    await expect(booking).toContainText('Cancelled')
    await expect(booking.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0)

    await page.goto('/events')
    await page.getByLabel('Event name').fill(runId)
    await page.getByRole('article').filter({ hasText: eventName }).getByRole('link', { name: eventName }).click()
    await expect(page.getByText('5 seats left')).toBeVisible()
  })
})

test('a user cannot open the admin page or book a sold-out event', async ({ page, request }) => {
  const runId = Date.now().toString(36).toUpperCase()
  const eventName = `Sold Out Show ${runId}`

  // Set up through the API, as this test is about what the user sees, not how the admin works.
  const adminLogin = await request.post('/api/auth/login', { data: ADMIN })
  const { token } = await adminLogin.json()
  const created = await request.post('/api/events', {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      eventCode: `SOLD-${runId}`,
      name: eventName,
      venue: 'Small Hall',
      category: 'THEATRE',
      dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      ticketPrice: 100,
      seatsAvailable: 0,
    },
  })
  expect(created.status()).toBe(201)

  await page.goto('/register')
  await page.getByLabel('Name').fill('Ravi Kumar')
  await page.getByLabel('Email').fill(`ravi.${runId.toLowerCase()}@example.com`)
  await page.getByLabel('Password', { exact: true }).fill('ravi-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Your account is ready')).toBeVisible()

  await page.goto('/admin')
  await expect(page).not.toHaveURL(/\/admin/)

  await page.goto('/events')
  await page.getByLabel('Event name').fill(runId)
  const card = page.getByRole('article').filter({ hasText: eventName })
  await expect(card.getByRole('button', { name: 'Sold out' })).toBeDisabled()
})
