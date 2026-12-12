import { describe, expect, it } from 'vitest'
import {
  dayEndIso,
  dayStartIso,
  formatEventDay,
  formatEventTime,
  formatPrice,
  hasStarted,
  isoToLocalInput,
  localInputToIso,
  totalPrice,
} from './format'

describe('formatPrice', () => {
  it.each([
    [499.5, '₹499.50'],
    [33.33, '₹33.33'],
    [1500, '₹1,500.00'],
    [0, '₹0.00'],
  ])('shows %d as %s', (amount, expected) => {
    expect(formatPrice(amount)).toBe(expected)
  })
})

describe('event date and time', () => {
  const iso = '2099-09-01T18:00:00.000Z'

  it('shows the day with the weekday', () => {
    expect(formatEventDay(iso, 'UTC')).toBe('Tue, 1 Sept 2099')
  })

  it('shows the time in a 12-hour clock', () => {
    expect(formatEventTime(iso, 'UTC')).toBe('6:00 pm')
  })

  it('shows the time in the visitor\'s own time zone', () => {
    expect(formatEventTime(iso, 'Asia/Kolkata')).toBe('11:30 pm')
  })
})

describe('hasStarted', () => {
  const start = '2026-06-01T10:00:00.000Z'

  it.each([
    ['before the start', '2026-06-01T09:59:59.999Z', false],
    ['at the exact start, matching the server rule', '2026-06-01T10:00:00.000Z', true],
    ['after the start', '2026-06-01T10:00:00.001Z', true],
  ])('is correct %s', (_description, now, expected) => {
    expect(hasStarted(start, new Date(now))).toBe(expected)
  })
})

describe('day range for the date filters', () => {
  it('starts the first day at the beginning of that day', () => {
    expect(dayStartIso('2099-09-01')).toBe('2099-09-01T00:00:00.000Z')
  })

  it('ends the last day at the end of that day, so events that evening are included', () => {
    expect(dayEndIso('2099-09-01')).toBe('2099-09-01T23:59:59.999Z')
  })
})

describe('totalPrice', () => {
  it.each([
    [33.33, 3, 99.99],
    [0.1, 3, 0.3],
    [499.5, 2, 999],
    [1499, 1, 1499],
  ])('%d x %d is exactly %d, with no floating point drift', (price, quantity, expected) => {
    expect(totalPrice(price, quantity)).toBe(expected)
  })
})

describe('date and time form fields', () => {
  it('shows an instant as the visitor\'s local date and time for a datetime-local field', () => {
    expect(isoToLocalInput('2099-09-01T18:05:00.000Z')).toBe('2099-09-01T18:05')
  })

  it('turns what was typed into the field back into a UTC instant', () => {
    expect(localInputToIso('2099-09-01T18:05')).toBe('2099-09-01T18:05:00.000Z')
  })
})
