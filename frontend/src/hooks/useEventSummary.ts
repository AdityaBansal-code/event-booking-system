import { useCallback, useEffect, useState } from 'react'
import { getEventSummary, type EventSummary } from '../api/events'
import type { ApiClient } from '../api/client'

/**
 * The admin's overview figures. If they cannot be loaded they simply stay empty: the list below
 * is what matters, and it shows its own errors.
 */
export function useEventSummary(api: ApiClient) {
  const [attempt, setAttempt] = useState(0)
  const [summary, setSummary] = useState<EventSummary | null>(null)

  useEffect(() => {
    let isLatest = true

    getEventSummary(api).then(
      (loaded) => {
        if (isLatest) setSummary(loaded)
      },
      () => undefined,
    )

    return () => {
      isLatest = false
    }
  }, [api, attempt])

  const reload = useCallback(() => setAttempt((count) => count + 1), [])

  return { summary, reload }
}
