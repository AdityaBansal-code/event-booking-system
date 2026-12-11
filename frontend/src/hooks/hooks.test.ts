import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedValue } from './useDebouncedValue'
import { useNow } from './useNow'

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
