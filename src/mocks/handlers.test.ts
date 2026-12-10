import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { api } from '../api/endpoints'
import { resetDb } from './db'
import { handlers } from './handlers'
import { CURRENT_USER_ID } from './seed/people'
import { DEFAULT_MOCK_SETTINGS, setMockSettings } from './settings'

const NOW = new Date('2026-12-09T08:30:00.000Z')
const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  setMockSettings({ minLatencyMs: 0, maxLatencyMs: 0, failureRate: 0 })
  await resetDb(NOW)
})
afterEach(() => setMockSettings(DEFAULT_MOCK_SETTINGS))

async function expectApiError(promise: Promise<unknown>, code: ApiError['code']) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ApiError)
  expect((error as ApiError).code).toBe(code)
}

describe('GET /api/requests', () => {
  it('returns all 1,000 seeded requests, newest first', async () => {
    const { items, total } = await api.listRequests()
    expect(total).toBe(1000)
    expect(items[0]?.id).toBe('req_1000')
    expect(Date.parse(items[0]?.receivedAt ?? '')).toBeGreaterThan(
      Date.parse(items[1]?.receivedAt ?? ''),
    )
  })

  it('filters by status, category, urgency and assignee together', async () => {
    const { items } = await api.listRequests({
      status: ['new', 'in_progress'],
      category: ['nda'],
      urgency: ['high', 'urgent'],
      assignee: CURRENT_USER_ID,
    })
    for (const item of items) {
      expect(['new', 'in_progress']).toContain(item.status)
      expect(item.category).toBe('nda')
      expect(['high', 'urgent']).toContain(item.urgency)
      expect(item.assigneeId).toBe(CURRENT_USER_ID)
    }
  })

  it('finds unassigned requests', async () => {
    const { items } = await api.listRequests({ assignee: 'unassigned' })
    expect(items.length).toBeGreaterThan(0)
    expect(items.every((item) => item.assigneeId === null)).toBe(true)
  })

  it('searches subject, body and requester name, case-insensitively', async () => {
    const bySubject = await api.listRequests({ q: 'MUTUAL nda' })
    expect(bySubject.total).toBeGreaterThan(0)
    for (const item of bySubject.items) {
      expect(`${item.subject} ${item.body}`.toLowerCase()).toContain('mutual')
    }
    const { items: people } = await api.listPeople()
    const requester = people.find((person) => person.role === 'requester')
    const byName = await api.listRequests({ q: requester?.name })
    expect(byName.items.every((item) => item.requesterId === requester?.id)).toBe(true)
  })

  it('sorts by due time', async () => {
    const { items } = await api.listRequests({ sort: 'due' })
    const due = items.map((item) => Date.parse(item.dueAt))
    expect(due).toEqual([...due].sort((a, b) => a - b))
  })

  it('rejects an unknown filter value', async () => {
    await expectApiError(
      // @ts-expect-error: deliberately invalid to test server-side validation
      api.listRequests({ status: ['archived'] }),
      'validation_failed',
    )
  })
})

describe('GET /api/requests/:id', () => {
  it('returns the request with its thread in order', async () => {
    const { items } = await api.listRequests({ status: ['done'] })
    const withThread = items[0]
    if (!withThread) throw new Error('Expected a done request in the seed')
    const { request, messages } = await api.getRequest(withThread.id)
    expect(request.id).toBe(withThread.id)
    const times = messages.map((message) => Date.parse(message.sentAt))
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  it('returns not_found for an unknown id', async () => {
    await expectApiError(api.getRequest('req_9999'), 'not_found')
  })
})

describe('PATCH /api/requests/:id', () => {
  it('updates and persists the change', async () => {
    const updated = await api.updateRequest('req_1000', {
      status: 'in_progress',
      assigneeId: 'per_bisi',
    })
    expect(updated).toMatchObject({ status: 'in_progress', assigneeId: 'per_bisi' })
    const { request } = await api.getRequest('req_1000')
    expect(request).toMatchObject({ status: 'in_progress', assigneeId: 'per_bisi' })
  })

  it('rejects an empty patch, unknown fields and non-lawyer assignees', async () => {
    await expectApiError(api.updateRequest('req_1000', {}), 'validation_failed')
    await expectApiError(
      // @ts-expect-error: deliberately invalid to test server-side validation
      api.updateRequest('req_1000', { subject: 'Changed' }),
      'validation_failed',
    )
    await expectApiError(
      api.updateRequest('req_1000', { assigneeId: 'per_001' }),
      'validation_failed',
    )
  })

  it('rejects a due time before the request arrived', async () => {
    await expectApiError(
      api.updateRequest('req_1000', { dueAt: '2020-01-01T00:00:00.000Z' }),
      'validation_failed',
    )
  })
})

describe('POST /api/requests/bulk', () => {
  it('assigns several requests at once', async () => {
    const ids = ['req_0998', 'req_0999', 'req_1000']
    const { items } = await api.bulkUpdateRequests(ids, { assigneeId: CURRENT_USER_ID })
    expect(items.map((item) => item.assigneeId)).toEqual(Array(3).fill(CURRENT_USER_ID))
  })

  it('changes nothing if any id is unknown', async () => {
    await expectApiError(
      api.bulkUpdateRequests(['req_1000', 'req_9999'], { status: 'done' }),
      'not_found',
    )
    const { request } = await api.getRequest('req_1000')
    expect(request.status).toBe('new')
  })
})

describe('POST /api/requests/:id/messages', () => {
  it('sends a reply and moves the request to Replied', async () => {
    const { message, request } = await api.addMessage('req_1000', {
      kind: 'reply',
      bodyHtml: '<p>Yes, go ahead.</p>',
    })
    expect(message).toMatchObject({ kind: 'reply', authorId: CURRENT_USER_ID })
    expect(request).toMatchObject({ status: 'replied', isUnread: false })
    const detail = await api.getRequest('req_1000')
    expect(detail.messages.at(-1)?.id).toBe(message.id)
  })

  it('adds an internal note without changing the status', async () => {
    const { request } = await api.addMessage('req_1000', {
      kind: 'note',
      bodyHtml: '<p>Check with Finance.</p>',
    })
    expect(request.status).toBe('new')
  })
})

describe('simulated failures', () => {
  it('fails every call when the failure rate is 1', async () => {
    setMockSettings({ failureRate: 1 })
    await expectApiError(api.listRequests(), 'network_failure')
    await expectApiError(api.updateRequest('req_1000', { status: 'done' }), 'network_failure')
  })

  it('leaves data untouched when a write fails', async () => {
    setMockSettings({ failureRate: 1 })
    await expectApiError(api.updateRequest('req_1000', { status: 'done' }), 'network_failure')
    setMockSettings({ failureRate: 0 })
    const { request } = await api.getRequest('req_1000')
    expect(request.status).toBe('new')
  })
})

describe('reference data', () => {
  it('lists people and policies', async () => {
    expect((await api.listPeople()).items).toHaveLength(43)
    expect((await api.listPolicies()).items).toHaveLength(12)
  })
})
