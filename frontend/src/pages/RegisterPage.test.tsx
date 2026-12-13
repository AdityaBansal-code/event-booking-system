import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { asha, errorResponse, jsonResponse, renderWithProviders } from '../test/render'
import { RegisterPage } from './RegisterPage'

function renderRegister(fetchFn: typeof fetch) {
  return renderWithProviders(
    <Routes>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/login" element={<p>login screen</p>} />
      <Route path="/" element={<p>home screen</p>} />
    </Routes>,
    { route: '/register', fetchFn },
  )
}

const registrationSucceeds = () =>
  vi.fn<typeof fetch>(async (input) =>
    String(input) === '/api/auth/register'
      ? jsonResponse(201, asha)
      : jsonResponse(200, { token: 'jwt', user: asha }),
  )

async function fillAndSubmit(
  user: ReturnType<typeof renderRegister>['user'],
  fields: { name?: string; email?: string; password?: string },
) {
  if (fields.name) await user.type(screen.getByLabelText('Name'), fields.name)
  if (fields.email) await user.type(screen.getByLabelText('Email'), fields.email)
  if (fields.password) await user.type(screen.getByLabelText('Password'), fields.password)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('RegisterPage', () => {
  it('confirms a successful registration with a notification', async () => {
    const { user } = renderRegister(registrationSucceeds())

    await fillAndSubmit(user, { name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse' })

    expect(await screen.findByText('Your account is ready')).toBeInTheDocument()
  })

  it('lets the password be shown while typing it', async () => {
    const { user } = renderRegister(registrationSucceeds())

    await user.click(screen.getByRole('button', { name: 'Show password' }))

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
  })

  it('shows the name, email and password fields, a button and a way back to login', () => {
    renderRegister(registrationSucceeds())

    expect(screen.getByRole('heading', { name: 'Create account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
  })

  it('creates the account, logs the user in and goes to the home page', async () => {
    const fetchFn = registrationSucceeds()
    const { user } = renderRegister(fetchFn)

    await fillAndSubmit(user, { name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse' })

    expect(await screen.findByText('home screen')).toBeInTheDocument()
    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'correct-horse',
    })
  })

  it("shows the server's reason when the email is already registered", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () =>
      errorResponse(409, 'EMAIL_TAKEN', 'An account with this email already exists'),
    )
    const { user } = renderRegister(fetchFn)

    await fillAndSubmit(user, { name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse' })

    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists')
    expect(screen.queryByText('home screen')).not.toBeInTheDocument()
  })

  it('explains each empty field without contacting the server', async () => {
    const fetchFn = registrationSucceeds()
    const { user } = renderRegister(fetchFn)

    await fillAndSubmit(user, {})

    expect(screen.getByText('Enter your name')).toBeInTheDocument()
    expect(screen.getByText('Enter your email')).toBeInTheDocument()
    expect(screen.getByText('Enter a password')).toBeInTheDocument()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('requires a password of at least 8 characters, as the server does', async () => {
    const fetchFn = registrationSucceeds()
    const { user } = renderRegister(fetchFn)

    await fillAndSubmit(user, { name: 'Asha Rao', email: 'asha@example.com', password: 'short' })

    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects an email address that is not valid', async () => {
    const fetchFn = registrationSucceeds()
    const { user } = renderRegister(fetchFn)

    await fillAndSubmit(user, { name: 'Asha Rao', email: 'asha@', password: 'correct-horse' })

    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('explains a long wait, because the free server sleeps and takes up to a minute to wake', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const fetchFn = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined))
      const { user } = renderRegister(fetchFn)
      await fillAndSubmit(user, { name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse' })

      await vi.advanceTimersByTimeAsync(5000)

      expect(await screen.findByRole('status')).toHaveTextContent(
        'The server is waking up. This can take up to a minute.',
      )
    } finally {
      vi.useRealTimers()
    }
  })
})
