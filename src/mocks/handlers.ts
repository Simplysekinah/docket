/**
 * Mock Service Worker handlers: a small REST server that runs in the browser.
 *
 * Every handler waits a random latency and may fail on purpose (see
 * settings.ts), so loading, error and rollback states can be seen and tested.
 * Request bodies are validated with the same Zod contract the client uses.
 */
import { delay, http, HttpResponse, type HttpResponseResolver } from 'msw'
import type { z } from 'zod'
import {
  BulkPatchSchema,
  NewMessageSchema,
  RequestListQuerySchema,
  RequestPatchSchema,
  type ApiErrorBody,
  type ApiErrorCode,
  type RequestDetailResponse,
  type RequestListResponse,
} from '../api/contract'
import { LegalRequestSchema, type LegalRequest, type Message } from '../domain/schemas'
import { getDb, type Db } from './db'
import { CURRENT_USER_ID } from './seed/people'
import { getMockSettings } from './settings'

/** Matches any origin, so the same handlers work in the browser and in Node tests. */
const api = (path: string) => `*/api${path}`

const STATUS_FOR: Record<ApiErrorCode, number> = {
  network_failure: 503,
  not_found: 404,
  validation_failed: 400,
  server_error: 500,
}

function errorResponse(code: ApiErrorCode, message: string) {
  return HttpResponse.json<ApiErrorBody>({ error: { code, message } }, { status: STATUS_FOR[code] })
}

function validationError(error: z.ZodError) {
  const detail = error.issues
    .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
    .join('; ')
  return errorResponse('validation_failed', detail)
}

/** Wraps a resolver with simulated latency and random failure. */
function simulated(resolver: HttpResponseResolver): HttpResponseResolver {
  return async (info) => {
    const { minLatencyMs, maxLatencyMs, failureRate } = getMockSettings()
    await delay(minLatencyMs + Math.random() * (maxLatencyMs - minLatencyMs))
    if (Math.random() < failureRate) {
      return errorResponse('network_failure', 'Simulated network failure. Please try again.')
    }
    return resolver(info)
  }
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return undefined
  }
}

/** Every word in the query must appear in the subject, body or requester name. */
function matchesSearch(request: LegalRequest, requesterName: string, query: string): boolean {
  const haystack = `${request.subject} ${request.body} ${requesterName}`.toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

const byTime =
  (key: 'receivedAt' | 'dueAt', direction: 1 | -1) => (a: LegalRequest, b: LegalRequest) =>
    direction * (Date.parse(a[key]) - Date.parse(b[key])) || a.id.localeCompare(b.id)

async function validateAssignee(db: Db, assigneeId: string | null | undefined) {
  if (assigneeId === undefined || assigneeId === null) return undefined
  const person = await db.get('people', assigneeId)
  if (person?.role !== 'lawyer') return `assigneeId: ${assigneeId} is not a lawyer`
  return undefined
}

export const handlers = [
  http.get(
    api('/requests'),
    simulated(async ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams)
      const query = RequestListQuerySchema.safeParse(params)
      if (!query.success) return validationError(query.error)
      const { status, category, urgency, assignee, q, sort } = query.data

      const db = await getDb()
      const [requests, people] = await Promise.all([db.getAll('requests'), db.getAll('people')])
      const names = new Map(people.map((person) => [person.id, person.name]))

      const items = requests
        .filter((item) => !status?.length || status.includes(item.status))
        .filter((item) => !category?.length || category.includes(item.category))
        .filter((item) => !urgency?.length || urgency.includes(item.urgency))
        .filter((item) =>
          assignee === undefined
            ? true
            : assignee === 'unassigned'
              ? item.assigneeId === null
              : item.assigneeId === assignee,
        )
        .filter((item) => !q || matchesSearch(item, names.get(item.requesterId) ?? '', q))
        .sort(
          sort === 'oldest'
            ? byTime('receivedAt', 1)
            : sort === 'due'
              ? byTime('dueAt', 1)
              : byTime('receivedAt', -1),
        )

      return HttpResponse.json<RequestListResponse>({ items, total: items.length })
    }),
  ),

  // Registered before /requests/:id so "bulk" is not read as an id.
  http.post(
    api('/requests/bulk'),
    simulated(async ({ request }) => {
      const body = BulkPatchSchema.safeParse(await readJson(request))
      if (!body.success) return validationError(body.error)
      const { ids, patch } = body.data

      const db = await getDb()
      const assigneeProblem = await validateAssignee(db, patch.assigneeId)
      if (assigneeProblem) return errorResponse('validation_failed', assigneeProblem)

      const tx = db.transaction('requests', 'readwrite')
      const existing = await Promise.all(ids.map((id) => tx.store.get(id)))
      const missing = ids.filter((_, index) => !existing[index])
      if (missing.length > 0) {
        tx.abort()
        await tx.done.catch(() => undefined)
        return errorResponse('not_found', `No requests with ids: ${missing.join(', ')}`)
      }
      const items = existing.map((item) => LegalRequestSchema.parse({ ...item, ...patch }))
      await Promise.all(items.map((item) => tx.store.put(item)))
      await tx.done
      return HttpResponse.json({ items })
    }),
  ),

  http.get(
    api('/requests/:id'),
    simulated(async ({ params }) => {
      const id = String(params.id)
      const db = await getDb()
      const request = await db.get('requests', id)
      if (!request) return errorResponse('not_found', `No request with id ${id}`)
      const messages = (await db.getAllFromIndex('messages', 'byRequest', id)).sort(
        (a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt),
      )
      return HttpResponse.json<RequestDetailResponse>({ request, messages })
    }),
  ),

  http.patch(
    api('/requests/:id'),
    simulated(async ({ params, request }) => {
      const id = String(params.id)
      const patch = RequestPatchSchema.safeParse(await readJson(request))
      if (!patch.success) return validationError(patch.error)

      const db = await getDb()
      const assigneeProblem = await validateAssignee(db, patch.data.assigneeId)
      if (assigneeProblem) return errorResponse('validation_failed', assigneeProblem)

      const existing = await db.get('requests', id)
      if (!existing) return errorResponse('not_found', `No request with id ${id}`)
      const updated = LegalRequestSchema.safeParse({ ...existing, ...patch.data })
      if (!updated.success) return validationError(updated.error)

      await db.put('requests', updated.data)
      return HttpResponse.json(updated.data)
    }),
  ),

  http.post(
    api('/requests/:id/messages'),
    simulated(async ({ params, request }) => {
      const id = String(params.id)
      const body = NewMessageSchema.safeParse(await readJson(request))
      if (!body.success) return validationError(body.error)

      const db = await getDb()
      const existing = await db.get('requests', id)
      if (!existing) return errorResponse('not_found', `No request with id ${id}`)

      const message: Message = {
        id: `msg_${crypto.randomUUID()}`,
        requestId: id,
        authorId: CURRENT_USER_ID,
        kind: body.data.kind,
        bodyHtml: body.data.bodyHtml,
        sentAt: new Date().toISOString(),
      }
      // Sending a reply moves the request to Replied; a note changes nothing.
      const updated: LegalRequest =
        message.kind === 'reply' ? { ...existing, status: 'replied', isUnread: false } : existing

      const tx = db.transaction(['messages', 'requests'], 'readwrite')
      await Promise.all([
        tx.objectStore('messages').put(message),
        tx.objectStore('requests').put(updated),
        tx.done,
      ])
      return HttpResponse.json({ message, request: updated }, { status: 201 })
    }),
  ),

  http.get(
    api('/people'),
    simulated(async () => {
      const db = await getDb()
      return HttpResponse.json({ items: await db.getAll('people') })
    }),
  ),

  http.get(
    api('/policies'),
    simulated(async () => {
      const db = await getDb()
      return HttpResponse.json({ items: await db.getAll('policyDocs') })
    }),
  ),
]
