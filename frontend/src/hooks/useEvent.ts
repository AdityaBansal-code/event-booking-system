import { useCallback, useEffect, useState } from 'react'
import { getEvent } from '../api/events'
import { ApiError, type ApiClient } from '../api/client'
import type { EventDetails } from '../api/types'

interface Settled {
  /** Which request this answer belongs to. */
  requestKey: string
  event: EventDetails | null
  error: { message: string; code: string } | null
}

/**
 * Loads one event. While a reload runs, the event already on screen stays there, and an answer
 * for a different event (the visitor moved on) is ignored. "Loading" is derived from the key.
 */
export function useEvent(api: ApiClient, id: string) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)
  const requestKey = `${attempt}|${id}`

  useEffect(() => {
    let isLatest = true

    getEvent(api, id).then(
      (event) => {
        if (isLatest) setSettled({ requestKey, event, error: null })
      },
      (failure: unknown) => {
        if (!isLatest) return
        const error =
          failure instanceof ApiError
            ? { message: failure.message, code: failure.code }
            : { message: 'Something went wrong. Please try again.', code: 'UNKNOWN_ERROR' }
        setSettled({ requestKey, event: null, error })
      },
    )

    return () => {
      isLatest = false
    }
  }, [api, id, requestKey])

  const reload = useCallback(() => setAttempt((count) => count + 1), [])

  const isCurrent = settled?.requestKey === requestKey
  const status = !isCurrent ? 'loading' : settled.error ? 'error' : 'success'
  // After a reload the old event stays visible, but one that belongs to another id must not.
  const event = settled?.event && settled.event.id === id ? settled.event : null

  return {
    status,
    event,
    error: isCurrent ? settled.error : null,
    reload,
  } as const
}
