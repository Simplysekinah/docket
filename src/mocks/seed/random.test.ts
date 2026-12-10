import { describe, expect, it } from 'vitest'
import { createRandom } from './random'

describe('createRandom', () => {
  it('gives the same sequence for the same seed', () => {
    const a = createRandom(42)
    const b = createRandom(42)
    expect(Array.from({ length: 5 }, a.next)).toEqual(Array.from({ length: 5 }, b.next))
  })

  it('gives a different sequence for a different seed', () => {
    expect(createRandom(1).next()).not.toBe(createRandom(2).next())
  })

  it('keeps int() within its inclusive bounds', () => {
    const random = createRandom(7)
    const values = Array.from({ length: 500 }, () => random.int(3, 5))
    expect(new Set(values)).toEqual(new Set([3, 4, 5]))
  })

  it('picks weighted keys roughly in proportion', () => {
    const random = createRandom(9)
    let heavy = 0
    for (let i = 0; i < 2000; i++) if (random.weighted({ heavy: 3, light: 1 }) === 'heavy') heavy++
    expect(heavy / 2000).toBeGreaterThan(0.7)
    expect(heavy / 2000).toBeLessThan(0.8)
  })

  it('throws when picking from an empty array', () => {
    expect(() => createRandom(1).pick([])).toThrow(RangeError)
  })
})
