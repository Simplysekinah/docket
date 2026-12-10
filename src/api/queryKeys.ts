/**
 * Query keys in one place. Keys are arrays from general to specific, so
 * invalidating ['requests'] refreshes every list and every detail at once.
 */
import type { RequestListParams } from './contract'

/**
 * Drop empty values and sort lists, so filters that mean the same thing
 * (status=new,done and status=done,new) share one cache entry.
 */
export function normaliseListParams(params: RequestListParams): RequestListParams {
  const normalised: RequestListParams = {}
  if (params.status?.length) normalised.status = [...params.status].sort()
  if (params.category?.length) normalised.category = [...params.category].sort()
  if (params.urgency?.length) normalised.urgency = [...params.urgency].sort()
  if (params.assignee) normalised.assignee = params.assignee
  const query = params.q?.trim()
  if (query) normalised.q = query
  normalised.sort = params.sort ?? 'newest'
  return normalised
}

export const requestKeys = {
  all: ['requests'] as const,
  lists: () => [...requestKeys.all, 'list'] as const,
  list: (params: RequestListParams) =>
    [...requestKeys.lists(), normaliseListParams(params)] as const,
  details: () => [...requestKeys.all, 'detail'] as const,
  detail: (id: string) => [...requestKeys.details(), id] as const,
}

export const peopleKeys = { all: ['people'] as const }
export const policyKeys = { all: ['policies'] as const }
