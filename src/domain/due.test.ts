import { describe, expect, it } from 'vitest'
import { computeDueAt } from './due'

describe('computeDueAt', () => {
  const receivedAt = '2026-12-01T09:00:00.000Z'

  it.each([
    ['urgent', '2026-12-01T13:00:00.000Z'],
    ['high', '2026-12-02T09:00:00.000Z'],
    ['normal', '2026-12-04T09:00:00.000Z'],
    ['low', '2026-12-06T09:00:00.000Z'],
  ] as const)('gives %s requests the right deadline', (urgency, expected) => {
    expect(computeDueAt(receivedAt, urgency)).toBe(expected)
  })

  it('handles a received time with a timezone offset', () => {
    expect(computeDueAt('2026-12-01T10:00:00+01:00', 'urgent')).toBe('2026-12-01T13:00:00.000Z')
  })

  it('throws on an invalid date', () => {
    expect(() => computeDueAt('not a date', 'high')).toThrow(RangeError)
  })
})
