import { useCallback, useEffect, useState } from 'react'
import { listEvents, type EventFilters } from '../api/events'
import { ApiError, type ApiClient } from '../api/client'
import type { EventDetails } from '../api/types'

interface Settled {
  /** Which request this answer belongs to. */
  requestKey: string
  events: EventDetails[]
  total: number
  error: string | null
}

/**
 * Loads one page of the events matching the filters. While a new search is running the previous results
 * stay on screen, and an answer that arrives after a newer search started is ignored.
 * "Loading" is derived: an answer only counts if it belongs to the search being asked for now.
 */
export function useEvents(api: ApiClient, filters: EventFilters, page = 1) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)
  const requestKey = `${attempt}|${page}|${JSON.stringify(filters)}`

  useEffect(() => {
    let isLatest = true

    listEvents(api, filters, page).then(
      ({ events, total }) => {
        if (isLatest) setSettled({ requestKey, events, total, error: null })
      },
      (error: unknown) => {
        if (!isLatest) return
        const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
        setSettled({ requestKey, events: [], total: 0, error: message })
      },
    )

    return () => {
      isLatest = false
    }
  }, [api, filters, page, requestKey])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  const isCurrent = settled?.requestKey === requestKey
  const status = !isCurrent ? 'loading' : settled.error ? 'error' : 'success'

  return {
    status,
    events: settled?.events ?? [],
    total: settled?.total ?? 0,
    error: isCurrent ? settled.error : null,
    retry,
  } as const
}
