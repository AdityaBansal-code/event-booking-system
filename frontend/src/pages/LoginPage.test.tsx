import { screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { asha, errorResponse, jsonResponse, renderWithProviders } from '../test/render'
import { LoginPage } from './LoginPage'

function renderLogin(fetchFn: typeof fetch, route: Parameters<typeof renderWithProviders>[1] = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<p>register screen</p>} />
      <Route path="/" element={<p>home screen</p>} />
      <Route path="/bookings" element={<p>bookings screen</p>} />
    </Routes>,
    { route: '/login', fetchFn, ...route },
  )
}

const loginSucceeds = () => vi.fn<typeof fetch>(async () => jsonResponse(200, { token: 'jwt', user: asha }))

async function fillAndSubmit(user: ReturnType<typeof renderLogin>['user'], email: string, password: string) {
  if (email) await user.type(screen.getByLabelText('Email'), email)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('LoginPage', () => {
  it('shows the email and password fields, a login button and a way to register', () => {
    renderLogin(loginSucceeds())

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled()
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
  })

  it('sends the credentials and goes to the home page when they are accepted', async () => {
    const fetchFn = loginSucceeds()
    const { user } = renderLogin(fetchFn)

    await fillAndSubmit(user, 'asha@example.com', 'correct-horse')

    expect(await screen.findByText('home screen')).toBeInTheDocument()
    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({
      email: 'asha@example.com',
      password: 'correct-horse',
    })
  })

  it('confirms a successful login with a notification', async () => {
    const { user } = renderLogin(loginSucceeds())

    await fillAndSubmit(user, 'asha@example.com', 'correct-horse')

    expect(await screen.findByText('You are logged in')).toBeInTheDocument()
  })

  it('lets the password be shown while typing it', async () => {
    const { user } = renderLogin(loginSucceeds())
    await user.type(screen.getByLabelText('Password'), 'correct-horse')

    await user.click(screen.getByRole('button', { name: 'Show password' }))

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
  })

  it('returns the user to the page they originally asked for', async () => {
    const { user } = renderLogin(loginSucceeds(), {
      route: { pathname: '/login', state: { from: { pathname: '/bookings' } } },
    })

    await fillAndSubmit(user, 'asha@example.com', 'correct-horse')

    expect(await screen.findByText('bookings screen')).toBeInTheDocument()
  })

  it("shows the server's reason when the login is rejected, and lets the user try again", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () =>
      errorResponse(401, 'UNAUTHENTICATED', 'Invalid email or password'),
    )
    const { user } = renderLogin(fetchFn)

    await fillAndSubmit(user, 'asha@example.com', 'wrong-password')

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled()
    expect(screen.queryByText('home screen')).not.toBeInTheDocument()
  })

  it('explains what to fix for empty fields without contacting the server', async () => {
    const fetchFn = loginSucceeds()
    const { user } = renderLogin(fetchFn)

    await fillAndSubmit(user, '', '')

    expect(screen.getByText('Enter your email')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects an email address that is not valid without contacting the server', async () => {
    const fetchFn = loginSucceeds()
    const { user } = renderLogin(fetchFn)

    await fillAndSubmit(user, 'not-an-email', 'correct-horse')

    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('shows progress and blocks a second submit while the request is running', async () => {
    let finish: (response: Response) => void = () => undefined
    const fetchFn = vi.fn<typeof fetch>(() => new Promise<Response>((resolve) => (finish = resolve)))
    const { user } = renderLogin(fetchFn)

    await fillAndSubmit(user, 'asha@example.com', 'correct-horse')

    const button = await screen.findByRole('button', { name: 'Logging in…' })
    expect(button).toBeDisabled()
    await user.click(button)
    expect(fetchFn).toHaveBeenCalledTimes(1)

    finish(jsonResponse(200, { token: 'jwt', user: asha }))
    await waitFor(() => expect(screen.getByText('home screen')).toBeInTheDocument())
  })

  it('explains a long wait, because the free server sleeps and takes up to a minute to wake', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const fetchFn = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined))
      const { user } = renderLogin(fetchFn)
      await fillAndSubmit(user, 'asha@example.com', 'correct-horse')
      expect(screen.queryByText(/waking up/i)).not.toBeInTheDocument()

      await vi.advanceTimersByTimeAsync(5000)

      expect(await screen.findByRole('status')).toHaveTextContent(
        'The server is waking up. This can take up to a minute.',
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows a friendly message when the server cannot be reached', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })
    const { user } = renderLogin(fetchFn)

    await fillAndSubmit(user, 'asha@example.com', 'correct-horse')

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
  })
})
