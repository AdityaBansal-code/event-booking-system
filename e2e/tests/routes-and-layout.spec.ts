import { expect, test, type Page } from '@playwright/test'
import { ADMIN } from '../playwright.config'

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'phone', width: 390, height: 844 },
]

/** Collects what a visitor would never want to see: console errors, page errors and failed requests. */
function watchForProblems(page: Page) {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console error: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin === new URL(page.url() || 'http://localhost').origin || url.hostname === 'localhost') {
      if (response.status() >= 400) problems.push(`${response.status()} ${url.pathname}`)
    }
  })
  return problems
}

/** Scrolls to the bottom in steps, so lazily loaded images start loading, then waits for them. */
async function loadWholePage(page: Page) {
  await page.waitForLoadState('networkidle')
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForLoadState('networkidle')
}

async function brokenImages(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.images]
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.getAttribute('src') ?? '(no src)'),
  )
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function logInAsAdmin(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(ADMIN.email)
  await page.getByLabel('Password', { exact: true }).fill(ADMIN.password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByText('You are logged in')).toBeVisible()
}

test.describe('every route renders cleanly', () => {
  let eventId = ''
  const runId = Date.now().toString(36).toUpperCase()

  test.beforeAll(async ({ request }) => {
    const login = await request.post('/api/auth/login', { data: ADMIN })
    const { token } = await login.json()
    const created = await request.post('/api/events', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        eventCode: `LAYOUT-${runId}`,
        name: `Layout Check ${runId}`,
        venue: 'A Venue With A Reasonably Long Name, Central Hall',
        category: 'CONFERENCE',
        dateTime: new Date(Date.now() + 14 * 864e5).toISOString(),
        ticketPrice: 1234.5,
        seatsAvailable: 40,
      },
    })
    eventId = (await created.json()).id
  })

  for (const viewport of VIEWPORTS) {
    test(`${viewport.name}: public pages (${viewport.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      const problems = watchForProblems(page)

      for (const [path, heading] of [
        ['/', /./],
        ['/login', 'Log in'],
        ['/register', 'Create account'],
      ] as const) {
        await page.goto(path)
        await expect(page.getByRole('heading').first()).toBeVisible()
        if (heading instanceof RegExp === false) await expect(page.getByRole('heading', { name: heading })).toBeVisible()
        await loadWholePage(page)
        expect(await horizontalOverflow(page), `horizontal overflow on ${path}`).toBeLessThanOrEqual(1)
        expect(await brokenImages(page), `broken images on ${path}`).toEqual([])
      }
      expect(problems).toEqual([])
    })

    test(`${viewport.name}: signed-in pages (${viewport.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      const problems = watchForProblems(page)
      await logInAsAdmin(page)

      const eventName = `Layout Check ${runId}`
      const screens: [string, 'link' | 'heading' | 'button', string][] = [
        ['/', 'link', eventName],
        ['/events', 'link', eventName],
        [`/events/${eventId}`, 'heading', 'Get tickets'],
        ['/bookings', 'heading', 'My bookings'],
        ['/admin', 'button', 'New event'],
      ]
      for (const [path, role, name] of screens) {
        // A full page load, which is what a refresh on a nested route does.
        await page.goto(path)
        // By role, so a link that is hidden behind the phone menu cannot be mistaken for the page itself.
        await expect(page.getByRole(role, { name }).first(), `${path} shows "${name}"`).toBeVisible()
        await loadWholePage(page)
        expect(await horizontalOverflow(page), `horizontal overflow on ${path}`).toBeLessThanOrEqual(1)
        expect(await brokenImages(page), `broken images on ${path}`).toEqual([])
      }
      expect(problems).toEqual([])
    })
  }

  test('a guest is sent to the login page from protected routes, and a user cannot reach admin', async ({ page }) => {
    for (const path of ['/events', '/bookings', '/admin', `/events/${eventId}`]) {
      await page.goto(path)
      await expect(page, `guest at ${path}`).toHaveURL(/\/login/)
    }

    const email = `layout.${runId.toLowerCase()}@example.com`
    await page.goto('/register')
    await page.getByLabel('Name').fill('Layout User')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill('layout-password')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Your account is ready')).toBeVisible()

    await page.goto('/admin')
    await expect(page).not.toHaveURL(/\/admin/)
    await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0)
  })

  test('the session survives a page refresh, and logging out ends it', async ({ page }) => {
    await logInAsAdmin(page)
    await page.goto('/bookings')
    await page.reload()
    await expect(page).toHaveURL(/\/bookings/)

    await page.getByRole('button', { name: 'Log out' }).first().click()
    await page.goto('/bookings')
    await expect(page).toHaveURL(/\/login/)
  })

  test('an unknown address and an unknown event are handled', async ({ page }) => {
    await logInAsAdmin(page)
    await page.goto('/this/does/not/exist')
    await expect(page).toHaveURL(/localhost:\d+\/$/)

    await page.goto('/events/no-such-event')
    await expect(page.getByText(/not found|does not exist|no longer/i).first()).toBeVisible()
  })
})
