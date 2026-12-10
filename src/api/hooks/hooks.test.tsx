// @vitest-environment jsdom
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { resetDb } from '../../mocks/db'
import { generateSeed } from '../../mocks/seed/generate'
import { handlers } from '../../mocks/handlers'
import { CURRENT_USER_ID } from '../../mocks/seed/people'
import { DEFAULT_MOCK_SETTINGS, setMockSettings } from '../../mocks/settings'
import { ApiError } from '../client'
import type { RequestDetailResponse, RequestListResponse } from '../contract'
import { createQueryClient } from '../queryClient'
import { requestKeys } from '../queryKeys'
import { useAddMessage, useBulkUpdateRequests, useUpdateRequest } from './mutations'
import { usePeopleById, useRequestDetail, useRequestList } from './queries'

const NOW = new Date('2026-12-09T08:30:00.000Z')
const server = setupServer(...handlers)
let queryClient: QueryClient

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  setMockSettings({ minLatencyMs: 0, maxLatencyMs: 0, failureRate: 0 })
  await resetDb(NOW)
  queryClient = createQueryClient()
  // Tests should see failures immediately, not after retries.
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } })
})
afterEach(() => {
  queryClient.clear()
  setMockSettings(DEFAULT_MOCK_SETTINGS)
})

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

const NEW_LIST = { status: ['new' as const] }
const cachedList = () => queryClient.getQueryData<RequestListResponse>(requestKeys.list(NEW_LIST))
const cachedDetail = (id: string) =>
  queryClient.getQueryData<RequestDetailResponse>(requestKeys.detail(id))

async function loadNewList() {
  const { result } = renderHook(() => useRequestList(NEW_LIST), { wrapper })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  return result.current.data
}

describe('read hooks', () => {
  it('loads a filtered list', async () => {
    const data = await loadNewList()
    const expected = generateSeed({ now: NOW }).requests.filter((r) => r.status === 'new').length
    expect(data?.total).toBe(expected)
    expect(data?.items.every((item) => item.status === 'new')).toBe(true)
  })

  it('shares one cache entry for filters in any order', async () => {
    const { result } = renderHook(
      () => [
        useRequestList({ status: ['new', 'done'] }),
        useRequestList({ status: ['done', 'new'], q: '  ' }),
      ],
      { wrapper },
    )
    await waitFor(() => expect(result.current[0]?.isSuccess).toBe(true))
    expect(queryClient.getQueryCache().findAll({ queryKey: requestKeys.lists() })).toHaveLength(1)
  })

  it('does not fetch a detail until there is an id', async () => {
    const { result, rerender } = renderHook(({ id }) => useRequestDetail(id), {
      wrapper,
      initialProps: { id: undefined as string | undefined },
    })
    expect(result.current.fetchStatus).toBe('idle')
    rerender({ id: 'req_1000' })
    await waitFor(() => expect(result.current.data?.request.id).toBe('req_1000'))
  })

  it('indexes people by id', async () => {
    const { result } = renderHook(() => usePeopleById(), { wrapper })
    await waitFor(() => expect(result.current.data?.get(CURRENT_USER_ID)?.name).toBe('Ada Okafor'))
  })

  it('exposes API errors as ApiError', async () => {
    setMockSettings({ failureRate: 1 })
    const { result } = renderHook(() => useRequestList(), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toBeInstanceOf(ApiError)
  })
})

describe('useUpdateRequest', () => {
  it('updates the cache before the server answers', async () => {
    await loadNewList()
    await queryClient.prefetchQuery({
      queryKey: requestKeys.detail('req_1000'),
      queryFn: async () => (await import('../endpoints')).api.getRequest('req_1000'),
    })
    setMockSettings({ minLatencyMs: 300, maxLatencyMs: 300 })
    const { result } = renderHook(() => useUpdateRequest(), { wrapper })

    act(() => result.current.mutate({ id: 'req_1000', patch: { assigneeId: 'per_bisi' } }))

    await waitFor(() => expect(cachedDetail('req_1000')?.request.assigneeId).toBe('per_bisi'))
    expect(result.current.isPending).toBe(true)
    expect(cachedList()?.items.find((item) => item.id === 'req_1000')?.assigneeId).toBe('per_bisi')
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('removes a request from lists it no longer matches, at once', async () => {
    const before = await loadNewList()
    setMockSettings({ minLatencyMs: 300, maxLatencyMs: 300 })
    const { result } = renderHook(() => useUpdateRequest(), { wrapper })

    act(() => result.current.mutate({ id: 'req_1000', patch: { status: 'done' } }))

    await waitFor(() =>
      expect(cachedList()?.items.some((item) => item.id === 'req_1000')).toBe(false),
    )
    expect(cachedList()?.total).toBe((before?.total ?? 0) - 1)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('rolls back every cached copy when the server fails', async () => {
    const before = await loadNewList()
    setMockSettings({ failureRate: 1, minLatencyMs: 100, maxLatencyMs: 100 })
    const { result } = renderHook(() => useUpdateRequest(), { wrapper })

    act(() => result.current.mutate({ id: 'req_1000', patch: { status: 'done' } }))
    await waitFor(() =>
      expect(cachedList()?.items.some((item) => item.id === 'req_1000')).toBe(false),
    )

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ code: 'network_failure' })
    expect(cachedList()).toEqual(before)
  })
})

describe('useBulkUpdateRequests', () => {
  it('assigns several requests and keeps the server versions', async () => {
    await loadNewList()
    const ids = ['req_0998', 'req_0999', 'req_1000']
    const { result } = renderHook(() => useBulkUpdateRequests(), { wrapper })

    act(() => result.current.mutate({ ids, patch: { assigneeId: CURRENT_USER_ID } }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const assigned = cachedList()?.items.filter((item) => ids.includes(item.id))
    expect(assigned?.map((item) => item.assigneeId)).toEqual(Array(3).fill(CURRENT_USER_ID))
  })

  it('rolls back all of them on failure', async () => {
    const before = await loadNewList()
    setMockSettings({ failureRate: 1 })
    const { result } = renderHook(() => useBulkUpdateRequests(), { wrapper })

    act(() => result.current.mutate({ ids: ['req_0999', 'req_1000'], patch: { status: 'done' } }))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(cachedList()).toEqual(before)
  })
})

describe('useAddMessage', () => {
  it('appends the reply to the thread and marks the request Replied', async () => {
    const detail = renderHook(() => useRequestDetail('req_1000'), { wrapper })
    await waitFor(() => expect(detail.result.current.isSuccess).toBe(true))
    const { result } = renderHook(() => useAddMessage(), { wrapper })

    act(() =>
      result.current.mutate({
        requestId: 'req_1000',
        message: { kind: 'reply', bodyHtml: '<p>Yes, go ahead.</p>' },
      }),
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(cachedDetail('req_1000')?.messages.at(-1)?.bodyHtml).toBe('<p>Yes, go ahead.</p>')
    expect(cachedDetail('req_1000')?.request.status).toBe('replied')
  })
})
