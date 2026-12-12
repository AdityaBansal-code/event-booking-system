import { describe, expect, it } from 'vitest'
import { EVENT_CATEGORIES } from '../api/types'
import { posterFor } from './poster'

describe('posterFor', () => {
  it('gives the same photograph for the same event every time', () => {
    const event = { eventCode: 'ROCK-1', category: 'CONCERT' as const }

    expect(posterFor(event)).toBe(posterFor({ ...event }))
  })

  it.each(EVENT_CATEGORIES)('picks a photograph that belongs to the %s category', (category) => {
    const folder = category.toLowerCase()

    expect(posterFor({ eventCode: 'ANY-1', category })).toMatch(new RegExp(String.raw`^/images/events/${folder}-\d+\.jpg$`))
  })

  it('uses more than one photograph within a category, so a page of events is not repetitive', () => {
    const photographs = new Set(
      Array.from({ length: 30 }, (_, index) => posterFor({ eventCode: `CODE-${index}`, category: 'CONCERT' })),
    )

    expect(photographs.size).toBeGreaterThan(1)
  })
})
