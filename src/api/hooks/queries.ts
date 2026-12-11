/**
 * Read hooks. Components get data only through these, never through fetch.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Person, PolicyDoc } from '../../domain/schemas'
import type { RequestListParams } from '../contract'
import { api } from '../endpoints'
import { normaliseListParams, peopleKeys, policyKeys, requestKeys } from '../queryKeys'

// select functions live outside the hooks so their identity is stable and
// TanStack Query only reruns them when the data changes.
const selectItems = <T>(data: { items: T[] }) => data.items
const selectPeopleById = (data: { items: Person[] }) =>
  new Map<string, Person>(data.items.map((person) => [person.id, person]))

export function useRequestList(
  params: RequestListParams = {},
  { enabled = true }: { enabled?: boolean } = {},
) {
  const normalised = normaliseListParams(params)
  return useQuery({
    enabled,
    queryKey: requestKeys.list(normalised),
    queryFn: ({ signal }) => api.listRequests(normalised, signal),
    // Keep showing the previous rows while a new filter loads, instead of a blank list.
    placeholderData: keepPreviousData,
  })
}

export function useRequestDetail(id: string | undefined) {
  return useQuery({
    queryKey: requestKeys.detail(id ?? ''),
    queryFn: ({ signal }) => api.getRequest(id ?? '', signal),
    enabled: Boolean(id),
  })
}

/** People rarely change, so they are fetched once per visit. */
export function usePeople() {
  return useQuery({
    queryKey: peopleKeys.all,
    queryFn: ({ signal }) => api.listPeople(signal),
    staleTime: Infinity,
    select: selectItems<Person>,
  })
}

/** People keyed by id, for looking up senders and assignees in rows. */
export function usePeopleById() {
  return useQuery({
    queryKey: peopleKeys.all,
    queryFn: ({ signal }) => api.listPeople(signal),
    staleTime: Infinity,
    select: selectPeopleById,
  })
}

export function usePolicies() {
  return useQuery({
    queryKey: policyKeys.all,
    queryFn: ({ signal }) => api.listPolicies(signal),
    staleTime: Infinity,
    select: selectItems<PolicyDoc>,
  })
}
