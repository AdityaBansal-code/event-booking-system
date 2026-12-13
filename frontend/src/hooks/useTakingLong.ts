import { useEffect, useState } from 'react'

/**
 * True once a running request has waited longer than `afterMs`. The API's free host sleeps when idle and
 * needs up to a minute to wake, so screens use this to explain the wait instead of looking frozen.
 */
export function useTakingLong(active: boolean, afterMs: number): boolean {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setSlow(true), afterMs)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [active, afterMs])

  // Derived, so the notice disappears in the same render the request finishes.
  return active && slow
}
