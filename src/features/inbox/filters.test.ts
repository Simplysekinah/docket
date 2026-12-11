import { describe, expect, it } from 'vitest'
import {
  canFilterAssignee,
  countActiveFilters,
  EMPTY_FILTERS,
  listParamsFor,
  parseFilters,
  writeFilters,
} from './filters'
import { VIEWS } from './views'

const parse = (query: string) => parseFilters(new URLSearchParams(query))

describe('parseFilters', () => {
  it('reads every filter from the query string', () => {
    expect(parse('status=new&category=nda,privacy&urgency=urgent&assignee=per_ada')).toEqual({
      status: ['new'],
      category: ['nda', 'privacy'],
      urgency: ['urgent'],
      assignee: 'per_ada',
    })
  })

  it('drops unknown values and duplicates, and uses canonical order', () => {
    expect(parse('category=vendor,bogus,nda,nda&urgency=').category).toEqual(['nda', 'vendor'])
    expect(parse('urgency=').urgency).toEqual([])
  })

  it('returns empty filters for an empty query', () => {
    expect(parse('')).toEqual(EMPTY_FILTERS)
  })
})

describe('writeFilters', () => {
  it('round-trips through the URL and leaves other keys alone', () => {
    const filters = { ...EMPTY_FILTERS, category: ['nda' as const], assignee: 'unassigned' }
    const written = writeFilters(new URLSearchParams('sort=due&status=new'), filters)
    expect(written.get('sort')).toBe('due')
    expect(written.has('status')).toBe(false)
    expect(parseFilters(written)).toEqual(filters)
  })
})

describe('countActiveFilters', () => {
  it('counts each selected value and the assignee', () => {
    expect(countActiveFilters(parse('category=nda,vendor&assignee=per_ada'))).toBe(3)
  })
})

describe('listParamsFor', () => {
  it('narrows a view, never widens it', () => {
    expect(listParamsFor(VIEWS.inbox, parse('status=new,done'))?.status).toEqual(['new'])
  })

  it('returns null when nothing in the view can match', () => {
    expect(listParamsFor(VIEWS.inbox, parse('status=done'))).toBeNull()
  })

  it('keeps a view’s fixed assignee over the filter', () => {
    expect(listParamsFor(VIEWS.mine, parse('assignee=per_bisi'))?.assignee).toBe('per_ada')
    expect(canFilterAssignee(VIEWS.mine)).toBe(false)
    expect(listParamsFor(VIEWS.inbox, parse('assignee=per_bisi'))?.assignee).toBe('per_bisi')
  })

  it('adds category and urgency only when set', () => {
    const params = listParamsFor(VIEWS.inbox, parse('category=nda'))
    expect(params?.category).toEqual(['nda'])
    expect(params?.urgency).toBeUndefined()
  })
})

describe('writeFilters order', () => {
  it('writes values in a fixed order whatever order they were picked in', () => {
    const written = writeFilters(new URLSearchParams(), {
      ...EMPTY_FILTERS,
      category: ['vendor', 'nda'],
    })
    expect(written.get('category')).toBe('nda,vendor')
  })
})
