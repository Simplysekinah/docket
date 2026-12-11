/**
 * List filters stored in the URL (requirement L3), so they survive a refresh
 * and can be shared as a link:
 *
 *   /inbox?category=nda,privacy&urgency=urgent&assignee=unassigned
 *
 * Parsing is forgiving: a hand-edited URL with an unknown value drops that
 * value instead of breaking the page.
 */
import type { RequestListParams } from '../../api/contract'
import {
  CATEGORIES,
  REQUEST_STATUSES,
  URGENCIES,
  type Category,
  type RequestStatus,
  type Urgency,
} from '../../domain/values'
import type { InboxView } from './views'

export interface ListFilters {
  status: RequestStatus[]
  category: Category[]
  urgency: Urgency[]
  /** A lawyer's id, "unassigned", or undefined for anyone. */
  assignee: string | undefined
}

export type MultiFilterKey = 'status' | 'category' | 'urgency'

export const EMPTY_FILTERS: ListFilters = {
  status: [],
  category: [],
  urgency: [],
  assignee: undefined,
}

/** Keep only known values, in their canonical order, without duplicates. */
function pick<T extends string>(raw: string | null, allowed: readonly T[]): T[] {
  if (!raw) return []
  const requested = new Set(raw.split(','))
  return allowed.filter((value) => requested.has(value))
}

export function parseFilters(search: URLSearchParams): ListFilters {
  const assignee = search.get('assignee')?.trim()
  return {
    status: pick(search.get('status'), REQUEST_STATUSES),
    category: pick(search.get('category'), CATEGORIES),
    urgency: pick(search.get('urgency'), URGENCIES),
    assignee: assignee || undefined,
  }
}

const CANONICAL: Record<MultiFilterKey, readonly string[]> = {
  status: REQUEST_STATUSES,
  category: CATEGORIES,
  urgency: URGENCIES,
}

/**
 * Write filters into a copy of the search params, leaving other keys alone.
 * Values are written in a fixed order, so the same filters always make the same URL.
 */
export function writeFilters(search: URLSearchParams, filters: ListFilters): URLSearchParams {
  const next = new URLSearchParams(search)
  for (const key of ['status', 'category', 'urgency'] as const) {
    const values = CANONICAL[key].filter((value) =>
      (filters[key] as readonly string[]).includes(value),
    )
    if (values.length > 0) next.set(key, values.join(','))
    else next.delete(key)
  }
  if (filters.assignee) next.set('assignee', filters.assignee)
  else next.delete('assignee')
  return next
}

export function countActiveFilters(filters: ListFilters): number {
  return (
    filters.status.length +
    filters.category.length +
    filters.urgency.length +
    (filters.assignee ? 1 : 0)
  )
}

/** The statuses a view allows a user to filter by: only those it contains. */
export function statusOptions(view: InboxView): readonly RequestStatus[] {
  return view.params.status ?? REQUEST_STATUSES
}

/** Views such as "Assigned to me" fix the assignee, so the filter is hidden there. */
export function canFilterAssignee(view: InboxView): boolean {
  return view.params.assignee === undefined
}

/**
 * The query for a view with filters applied. Filters narrow a view, never
 * widen it: a status filter is intersected with the view's statuses, and a
 * view's fixed assignee wins over the filter.
 *
 * Returns null when the filters cannot match anything in this view (only
 * possible with a hand-edited URL), so the list can say so without a request.
 */
export function listParamsFor(view: InboxView, filters: ListFilters): RequestListParams | null {
  const viewStatus = view.params.status
  const status =
    filters.status.length === 0
      ? viewStatus
      : viewStatus
        ? viewStatus.filter((value) => filters.status.includes(value))
        : filters.status

  if (status && status.length === 0) return null

  return {
    ...view.params,
    status,
    category: filters.category.length > 0 ? filters.category : undefined,
    urgency: filters.urgency.length > 0 ? filters.urgency : undefined,
    assignee: view.params.assignee ?? filters.assignee,
  }
}
