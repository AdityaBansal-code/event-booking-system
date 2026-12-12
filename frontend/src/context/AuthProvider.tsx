import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { createApiClient } from '../api/client'
import type { LoginResponse } from '../api/types'
import { AuthContext, SESSION_STORAGE_KEY, type AuthContextValue, type Session } from './authState'

/** Reads the saved session, treating anything missing or damaged as "logged out". */
function readStoredSession(): Session | null {
  try {
    const stored = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? 'null')
    if (typeof stored?.token === 'string' && typeof stored?.user?.id === 'string') {
      return stored as Session
    }
  } catch {
    // Unreadable storage or invalid JSON: start logged out.
  }
  return null
}

function writeStoredSession(session: Session | null): void {
  try {
    if (session) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // Storage can be blocked (private mode); the session then lasts until the page closes.
  }
}

interface AuthProviderProps {
  children: ReactNode
  /** Lets tests replace the network. */
  fetchFn?: typeof fetch
}

export function AuthProvider({ children, fetchFn }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(readStoredSession)
  const token = session?.token ?? null

  const updateSession = useCallback((next: Session | null) => {
    writeStoredSession(next)
    setSession(next)
  }, [])

  const logout = useCallback(() => updateSession(null), [updateSession])

  // Rebuilt when the token changes, so the client always sends the current session's token.
  const api = useMemo(
    () => createApiClient({ baseUrl: import.meta.env.VITE_API_URL, getToken: () => token, onUnauthorized: logout, fetchFn }),
    [token, logout, fetchFn],
  )

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.request<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      updateSession({ token: response.token, user: response.user })
    },
    [api, updateSession],
  )

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await api.request('/api/auth/register', { method: 'POST', body: { name, email, password } })
      await login(email, password)
    },
    [api, login],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAdmin: session?.user.role === 'ADMIN',
      api,
      login,
      register,
      logout,
    }),
    [session, api, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
