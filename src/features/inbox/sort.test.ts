import { describe, expect, it } from 'vitest'
import { parseSort, writeSort } from './sort'

describe('parseSort', () => {
  it('reads a known sort and falls back to newest', () => {
    expect(parseSort(new URLSearchParams('sort=due'))).toBe('due')
    expect(parseSort(new URLSearchParams('sort=oldest'))).toBe('oldest')
    expect(parseSort(new URLSearchParams('sort=random'))).toBe('newest')
    expect(parseSort(new URLSearchParams(''))).toBe('newest')
  })
})

describe('writeSort', () => {
  it('leaves the default out of the URL and keeps other keys', () => {
    expect(writeSort(new URLSearchParams('category=nda'), 'due').toString()).toBe(
      'category=nda&sort=due',
    )
    expect(writeSort(new URLSearchParams('category=nda&sort=due'), 'newest').toString()).toBe(
      'category=nda',
    )
  })
})
