import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedValue } from './useDebouncedValue'
import { useNow } from './useNow'
import { useTakingLong } from './useTakingLong'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useNow', () => {
  it('starts at the current time', () => {
    vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))

    const { result } = renderHook(() => useNow(1000))

    expect(result.current.toISOString()).toBe('2026-06-01T10:00:00.000Z')
  })

  it('moves forward as time passes, so screens can notice an event has started', () => {
    vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))
    const { result } = renderHook(() => useNow(1000))

    act(() => {
      vi.advanceTimersByTime(3000)
    })

    expect(result.current.toISOString()).toBe('2026-06-01T10:00:03.000Z')
  })

  it('stops its timer when the screen goes away', () => {
    const { unmount } = renderHook(() => useNow(1000))

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('useDebouncedValue', () => {
  it('gives the first value straight away', () => {
    const { result } = renderHook(() => useDebouncedValue('a', 300))

    expect(result.current).toBe('a')
  })

  it('waits for the value to stop changing before passing it on', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
      initialProps: { value: 'a' },
    })

    rerender({ value: 'ab' })
    act(() => {
      vi.advanceTimersByTime(299)
    })
    expect(result.current).toBe('a')

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current).toBe('ab')
  })

  it('skips the in-between values when typing quickly', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
      initialProps: { value: '' },
    })

    for (const typed of ['r', 'ro', 'roc', 'rock']) {
      rerender({ value: typed })
      act(() => {
        vi.advanceTimersByTime(100)
      })
    }
    expect(result.current).toBe('')

    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(result.current).toBe('rock')
  })
})

describe('useTakingLong', () => {
  it('is false while a request is running, until the wait passes the limit', () => {
    const { result } = renderHook(() => useTakingLong(true, 5000))

    act(() => {
      vi.advanceTimersByTime(4999)
    })
    expect(result.current).toBe(false)

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current).toBe(true)
  })

  it('is false when nothing is running', () => {
    const { result } = renderHook(() => useTakingLong(false, 5000))

    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    expect(result.current).toBe(false)
  })

  it('goes back to false once the request finishes', () => {
    const { result, rerender } = renderHook(({ active }) => useTakingLong(active, 5000), {
      initialProps: { active: true },
    })
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    rerender({ active: false })

    expect(result.current).toBe(false)
  })

  it('starts counting again for the next request', () => {
    const { result, rerender } = renderHook(({ active }) => useTakingLong(active, 5000), {
      initialProps: { active: true },
    })
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    rerender({ active: false })

    rerender({ active: true })

    expect(result.current).toBe(false)
  })
})
