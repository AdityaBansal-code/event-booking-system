import { createContext } from 'react'
import type { ApiClient } from '../api/client'
import type { User } from '../api/types'

export const SESSION_STORAGE_KEY = 'event-booking.session'

export interface Session {
  token: string
  user: User
}

export interface AuthContextValue {
  user: User | null
  isAdmin: boolean
  /** The shared API client: it sends this session's token and logs out when the server rejects it. */
  api: ApiClient
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
