import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import type { User } from '../api/types'
import { AuthProvider } from './AuthProvider'
import { SESSION_STORAGE_KEY } from './authState'
import { useAuth } from './useAuth'

const asha: User = { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'USER' }
const admin: User = { id: 'a1', name: 'Administrator', email: 'admin@eventbooking.com', role: 'ADMIN' }

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Handler = (url: string, body: unknown) => Response

function setup(handler: Handler) {
  const fetchFn = vi.fn<typeof fetch>(async (input, init) =>
    handler(String(input), init?.body ? JSON.parse(String(init.body)) : undefined),
  )
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider fetchFn={fetchFn}>{children}</AuthProvider>
  )
  return { ...renderHook(() => useAuth(), { wrapper }), fetchFn }
}

function storeSession(user: User, token = 'stored.jwt.token') {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token, user }))
}

beforeEach(() => {
  localStorage.clear()
})

describe('AuthProvider', () => {
  it('starts logged out when nothing is stored', () => {
    const { result } = setup(() => jsonResponse(200, {}))

    expect(result.current.user).toBeNull()
    expect(result.current.isAdmin).toBe(false)
  })

  it('logs in, exposes the user, and keeps the session in localStorage', async () => {
    const { result, fetchFn } = setup(() => jsonResponse(200, { token: 'new.jwt.token', user: asha }))

    await act(() => result.current.login('asha@example.com', 'correct-horse'))

    expect(fetchFn).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({ method: 'POST' }))
    expect(result.current.user).toEqual(asha)
    expect(result.current.isAdmin).toBe(false)
    expect(JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY)!)).toEqual({ token: 'new.jwt.token', user: asha })
  })

  it('knows when the logged-in user is an admin', async () => {
    const { result } = setup(() => jsonResponse(200, { token: 'admin.jwt.token', user: admin }))

    await act(() => result.current.login('admin@eventbooking.com', 'secret-pass'))

    expect(result.current.isAdmin).toBe(true)
  })

  it('stays logged out and stores nothing when the login is rejected', async () => {
    const { result } = setup(() =>
      jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Invalid email or password' } }),
    )

    const attempt = act(() => result.current.login('asha@example.com', 'wrong'))

    await expect(attempt).rejects.toMatchObject({ status: 401, message: 'Invalid email or password' })
    expect(result.current.user).toBeNull()
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('restores a stored session on load', () => {
    storeSession(asha)

    const { result } = setup(() => jsonResponse(200, {}))

    expect(result.current.user).toEqual(asha)
  })

  it('ignores a stored session that is damaged, instead of crashing', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{not valid json')

    const { result } = setup(() => jsonResponse(200, {}))

    expect(result.current.user).toBeNull()
  })

  it('ignores a stored session that is missing its token', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ user: asha }))

    const { result } = setup(() => jsonResponse(200, {}))

    expect(result.current.user).toBeNull()
  })

  it('logs out: clears the user and the stored session', () => {
    storeSession(asha)
    const { result } = setup(() => jsonResponse(200, {}))

    act(() => result.current.logout())

    expect(result.current.user).toBeNull()
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('sends the stored token with requests made through the shared api client', async () => {
    storeSession(asha, 'stored.jwt.token')
    const { result, fetchFn } = setup(() => jsonResponse(200, []))

    await act(() => result.current.api.request('/api/events'))

    const [, init] = fetchFn.mock.calls[0]
    expect((init as { headers: Record<string, string> }).headers.Authorization).toBe('Bearer stored.jwt.token')
  })

  it('logs the user out when the server says the session has expired', async () => {
    storeSession(asha)
    const { result } = setup(() =>
      jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Invalid or expired token' } }),
    )

    await act(() => result.current.api.request('/api/events').catch(() => undefined))

    expect(result.current.user).toBeNull()
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('registers a new account and then logs it in with the same credentials', async () => {
    const calls: string[] = []
    const { result, fetchFn } = setup((url) => {
      calls.push(url)
      return url === '/api/auth/register'
        ? jsonResponse(201, asha)
        : jsonResponse(200, { token: 'new.jwt.token', user: asha })
    })

    await act(() => result.current.register('Asha Rao', 'asha@example.com', 'correct-horse'))

    expect(calls).toEqual(['/api/auth/register', '/api/auth/login'])
    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'correct-horse',
    })
    expect(JSON.parse(String(fetchFn.mock.calls[1][1]?.body))).toEqual({
      email: 'asha@example.com',
      password: 'correct-horse',
    })
    expect(result.current.user).toEqual(asha)
  })

  it('does not log in when registration fails, and passes the reason on', async () => {
    const { result, fetchFn } = setup(() =>
      jsonResponse(409, { error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists' } }),
    )

    const attempt = act(() => result.current.register('Asha Rao', 'asha@example.com', 'correct-horse'))

    await expect(attempt).rejects.toBeInstanceOf(ApiError)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(result.current.user).toBeNull()
  })
})
