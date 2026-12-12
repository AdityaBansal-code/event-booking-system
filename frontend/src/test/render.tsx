import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter, type InitialEntry } from 'react-router-dom'
import type { User } from '../api/types'
import { AuthProvider } from '../context/AuthProvider'
import { SESSION_STORAGE_KEY } from '../context/authState'
import { ToastProvider } from '../context/ToastProvider'

export const asha: User = { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'USER' }
export const admin: User = { id: 'a1', name: 'Administrator', email: 'admin@eventbooking.com', role: 'ADMIN' }

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export function errorResponse(status: number, code: string, message: string): Response {
  return jsonResponse(status, { error: { code, message } })
}

interface RenderOptions {
  route?: InitialEntry
  /** Starts the test already logged in as this user. */
  user?: User
  fetchFn?: typeof fetch
}

/** Renders a screen the way the real app does: inside a router and the auth provider. */
export function renderWithProviders(ui: ReactElement, { route = '/', user, fetchFn }: RenderOptions = {}) {
  localStorage.clear()
  if (user) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token: 'test.jwt.token', user }))

  return {
    user: userEvent.setup(),
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider fetchFn={fetchFn}>
          <ToastProvider>{ui}</ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    ),
  }
}
