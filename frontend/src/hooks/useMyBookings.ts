import { useCallback, useEffect, useState } from 'react'
import { listMyBookings } from '../api/bookings'
import { ApiError, type ApiClient } from '../api/client'
import type { BookingWithEvent } from '../api/types'

interface Settled {
  /** Which request this answer belongs to. */
  attempt: number
  bookings: BookingWithEvent[]
  error: string | null
}

/** Loads the user's bookings. After `reload` the old list stays on screen until the new one arrives. */
export function useMyBookings(api: ApiClient) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)

  useEffect(() => {
    let isLatest = true

    listMyBookings(api).then(
      (bookings) => {
        if (isLatest) setSettled({ attempt, bookings, error: null })
      },
      (error: unknown) => {
        if (!isLatest) return
        const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
        setSettled({ attempt, bookings: [], error: message })
      },
    )

    return () => {
      isLatest = false
    }
  }, [api, attempt])

  const reload = useCallback(() => setAttempt((count) => count + 1), [])

  const isCurrent = settled?.attempt === attempt
  const status = !isCurrent ? 'loading' : settled.error ? 'error' : 'success'

  return { status, bookings: settled?.bookings ?? [], error: isCurrent ? settled.error : null, reload } as const
}
