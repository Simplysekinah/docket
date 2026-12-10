/**
 * Filter and sort rules for the request list, shared by the mock server and
 * the client. The server uses them to answer GET /api/requests; the client
 * uses them to update cached lists optimistically, so a request that no longer
 * matches a list's filters leaves it instantly instead of after a refetch.
 */
import type { LegalRequest } from '../domain/schemas'
import type { RequestListParams, SortOrder } from './contract'

/** Status, category, urgency and assignee. Search is server-only. */
export function matchesFilters(request: LegalRequest, params: RequestListParams): boolean {
  const { status, category, urgency, assignee } = params
  if (status?.length && !status.includes(request.status)) return false
  if (category?.length && !category.includes(request.category)) return false
  if (urgency?.length && !urgency.includes(request.urgency)) return false
  if (assignee === 'unassigned') return request.assigneeId === null
  if (assignee !== undefined) return request.assigneeId === assignee
  return true
}

/** Every word in the query must appear in the subject, body or requester name. */
export function matchesSearch(
  request: LegalRequest,
  requesterName: string,
  query: string,
): boolean {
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

export const SORT_COMPARATORS: Record<SortOrder, (a: LegalRequest, b: LegalRequest) => number> = {
  newest: byTime('receivedAt', -1),
  oldest: byTime('receivedAt', 1),
  due: byTime('dueAt', 1),
}
