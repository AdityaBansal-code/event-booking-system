import { useCallback, useEffect, useState } from 'react'
import { listEvents, type EventFilters } from '../api/events'
import { ApiError, type ApiClient } from '../api/client'
import type { EventDetails } from '../api/types'

interface Settled {
  /** Which request this answer belongs to. */
  requestKey: string
  events: EventDetails[]
  error: string | null
}

/**
 * Loads the events matching the filters. While a new search is running the previous results
 * stay on screen, and an answer that arrives after a newer search started is ignored.
 * "Loading" is derived: an answer only counts if it belongs to the search being asked for now.
 */
export function useEvents(api: ApiClient, filters: EventFilters) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)
  const requestKey = `${attempt}|${JSON.stringify(filters)}`

  useEffect(() => {
    let isLatest = true

    listEvents(api, filters).then(
      (events) => {
        if (isLatest) setSettled({ requestKey, events, error: null })
      },
      (error: unknown) => {
        if (!isLatest) return
        const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
        setSettled({ requestKey, events: [], error: message })
      },
    )

    return () => {
      isLatest = false
    }
  }, [api, filters, requestKey])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  const isCurrent = settled?.requestKey === requestKey
  const status = !isCurrent ? 'loading' : settled.error ? 'error' : 'success'

  return {
    status,
    events: settled?.events ?? [],
    error: isCurrent ? settled.error : null,
    retry,
  } as const
}
