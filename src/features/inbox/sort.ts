/**
 * List sort order, stored in the URL as ?sort=oldest or ?sort=due
 * (requirement L4). Newest is the default and is left out of the URL.
 * Sorting is separate from filters, so "Clear filters" keeps it.
 */
import { SORT_ORDERS, type SortOrder } from '../../api/contract'

export const DEFAULT_SORT: SortOrder = 'newest'

export const SORT_LABELS: Record<SortOrder, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  due: 'Due soonest',
}

export function parseSort(search: URLSearchParams): SortOrder {
  const value = search.get('sort')
  return SORT_ORDERS.find((order) => order === value) ?? DEFAULT_SORT
}

/** Write the sort into a copy of the search params, leaving other keys alone. */
export function writeSort(search: URLSearchParams, sort: SortOrder): URLSearchParams {
  const next = new URLSearchParams(search)
  if (sort === DEFAULT_SORT) next.delete('sort')
  else next.set('sort', sort)
  return next
}
