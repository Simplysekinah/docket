import { describe, expect, it } from 'vitest'
import { ApiError } from './client'
import { shouldRetry } from './queryClient'
import { normaliseListParams, requestKeys } from './queryKeys'

describe('normaliseListParams', () => {
  it('sorts lists, drops empty values and defaults the sort', () => {
    expect(
      normaliseListParams({ status: ['done', 'new'], category: [], q: '  ', assignee: '' }),
    ).toEqual({ status: ['new', 'done'].sort(), sort: 'newest' })
  })

  it('does not change the caller’s arrays', () => {
    const status = ['done' as const, 'new' as const]
    normaliseListParams({ status })
    expect(status).toEqual(['done', 'new'])
  })
})

describe('requestKeys', () => {
  it('nests every key under ["requests"]', () => {
    expect(requestKeys.list({}).slice(0, 2)).toEqual(['requests', 'list'])
    expect(requestKeys.detail('req_1')).toEqual(['requests', 'detail', 'req_1'])
  })
})

describe('shouldRetry', () => {
  it('retries network failures twice and nothing else', () => {
    const network = new ApiError('network_failure', 'down', 0)
    expect(shouldRetry(0, network)).toBe(true)
    expect(shouldRetry(1, network)).toBe(true)
    expect(shouldRetry(2, network)).toBe(false)
    expect(shouldRetry(0, new ApiError('not_found', 'gone', 404))).toBe(false)
    expect(shouldRetry(0, new Error('bug'))).toBe(false)
  })
})
