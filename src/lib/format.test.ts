import { describe, expect, it } from 'vitest'
import { formatListTime, initials, previewText } from './format'

describe('formatListTime', () => {
  const now = new Date(2026, 11, 9, 14, 0) // Wed 9 Dec 2026, 14:00 local time

  it('shows the time for today', () => {
    expect(formatListTime(new Date(2026, 11, 9, 9, 25).toISOString(), now)).toBe('09:25')
  })

  it('shows Yesterday, then the weekday, then the date', () => {
    expect(formatListTime(new Date(2026, 11, 8, 23, 0).toISOString(), now)).toBe('Yesterday')
    expect(formatListTime(new Date(2026, 11, 4, 10, 0).toISOString(), now)).toBe('Fri')
    expect(formatListTime(new Date(2026, 10, 12, 10, 0).toISOString(), now)).toBe('12 Nov')
  })
})

describe('initials', () => {
  it('takes the first letter of the first two names', () => {
    expect(initials('Ada Okafor')).toBe('AO')
    expect(initials('Tolu')).toBe('T')
    expect(initials('  ibrahim  musa  bello ')).toBe('IM')
  })
})

describe('previewText', () => {
  it('flattens whitespace and trims long text with an ellipsis', () => {
    expect(previewText('Hi team,\n\nQuick one')).toBe('Hi team, Quick one')
    expect(previewText('a'.repeat(200), 10)).toBe(`${'a'.repeat(9)}…`)
  })
})
