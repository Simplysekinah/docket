/**
 * Write hooks with optimistic updates (requirement R1).
 *
 * The cache changes first, so the UI responds instantly. Then the API is
 * called. If the call fails, every cached list and detail goes back to the
 * snapshot taken before the change, and the error is returned to the caller
 * to explain. Either way the lists are refetched afterwards so they end up
 * matching the server.
 *
 * Known trade-off: rollback restores a whole snapshot, so if two changes are
 * in flight and the first fails, the second's optimistic state is briefly
 * undone too. The refetch after both settle puts it right.
 */
import { useMutation, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'
import type { LegalRequest } from '../../domain/schemas'
import type {
  NewMessage,
  RequestDetailResponse,
  RequestListParams,
  RequestListResponse,
  RequestPatch,
} from '../contract'
import { api } from '../endpoints'
import { matchesFilters } from '../filtering'
import { requestKeys } from '../queryKeys'

type Snapshot = [QueryKey, unknown][]

interface OptimisticContext {
  snapshot: Snapshot
}

function takeSnapshot(queryClient: QueryClient): Snapshot {
  return queryClient.getQueriesData({ queryKey: requestKeys.all })
}

function restoreSnapshot(queryClient: QueryClient, snapshot: Snapshot): void {
  for (const [key, data] of snapshot) queryClient.setQueryData(key, data)
}

/**
 * Apply a change to every cached copy of the given requests. In lists, a
 * request that no longer matches the list's filters is removed from it.
 */
export function updateRequestsInCache(
  queryClient: QueryClient,
  ids: readonly string[],
  change: RequestPatch | ((request: LegalRequest) => LegalRequest),
): void {
  const idSet = new Set(ids)
  const apply = (request: LegalRequest): LegalRequest =>
    typeof change === 'function' ? change(request) : { ...request, ...change }

  for (const [key, data] of queryClient.getQueriesData<RequestListResponse>({
    queryKey: requestKeys.lists(),
  })) {
    if (!data) continue
    const params = (key[2] ?? {}) as RequestListParams
    const items = data.items
      .map((item) => (idSet.has(item.id) ? apply(item) : item))
      .filter((item) => !idSet.has(item.id) || matchesFilters(item, params))
    queryClient.setQueryData<RequestListResponse>(key, {
      items,
      total: data.total - (data.items.length - items.length),
    })
  }

  for (const id of ids) {
    queryClient.setQueryData<RequestDetailResponse>(requestKeys.detail(id), (detail) =>
      detail ? { ...detail, request: apply(detail.request) } : detail,
    )
  }
}

/** Replace cached copies with the server's version after a successful write. */
function storeServerVersions(queryClient: QueryClient, requests: readonly LegalRequest[]): void {
  const byId = new Map(requests.map((request) => [request.id, request]))
  updateRequestsInCache(queryClient, [...byId.keys()], (request) => byId.get(request.id) ?? request)
}

function useOptimisticRequestMutation<TVariables, TData>(options: {
  mutationFn: (variables: TVariables) => Promise<TData>
  optimistic: (variables: TVariables) => { ids: string[]; patch: RequestPatch }
  serverVersions: (data: TData) => LegalRequest[]
}) {
  const queryClient = useQueryClient()

  return useMutation<TData, Error, TVariables, OptimisticContext>({
    mutationFn: options.mutationFn,
    onMutate: async (variables) => {
      // Stop in-flight fetches so a late response cannot overwrite the optimistic state.
      await queryClient.cancelQueries({ queryKey: requestKeys.all })
      const snapshot = takeSnapshot(queryClient)
      const { ids, patch } = options.optimistic(variables)
      updateRequestsInCache(queryClient, ids, patch)
      return { snapshot }
    },
    onError: (_error, _variables, context) => {
      if (context) restoreSnapshot(queryClient, context.snapshot)
    },
    onSuccess: (data) => {
      storeServerVersions(queryClient, options.serverVersions(data))
    },
    // Refetch in the background. Returning the promise would keep the mutation
    // pending until every list refetched (and retried), delaying its result.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: requestKeys.lists() })
    },
  })
}

export interface UpdateRequestVariables {
  id: string
  patch: RequestPatch
}

/** Change one request: status, assignee, category, urgency, due time, read state or tags. */
export function useUpdateRequest() {
  return useOptimisticRequestMutation({
    mutationFn: ({ id, patch }: UpdateRequestVariables) => api.updateRequest(id, patch),
    optimistic: ({ id, patch }) => ({ ids: [id], patch }),
    serverVersions: (request) => [request],
  })
}

export interface BulkUpdateVariables {
  ids: string[]
  patch: RequestPatch
}

/** Apply one change to many requests (requirement L6). All or nothing. */
export function useBulkUpdateRequests() {
  return useOptimisticRequestMutation({
    mutationFn: ({ ids, patch }: BulkUpdateVariables) => api.bulkUpdateRequests(ids, patch),
    optimistic: ({ ids, patch }) => ({ ids, patch }),
    serverVersions: (data) => data.items,
  })
}

export interface AddMessageVariables {
  requestId: string
  message: NewMessage
}

/**
 * Send a reply or add an internal note. Not optimistic: "send with undo"
 * (requirement A7) holds the reply in the UI for five seconds before calling this.
 */
export function useAddMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ requestId, message }: AddMessageVariables) => api.addMessage(requestId, message),
    onSuccess: ({ message, request }) => {
      queryClient.setQueryData<RequestDetailResponse>(requestKeys.detail(request.id), (detail) =>
        detail ? { request, messages: [...detail.messages, message] } : detail,
      )
      storeServerVersions(queryClient, [request])
    },
    // Refetch in the background. Returning the promise would keep the mutation
    // pending until every list refetched (and retried), delaying its result.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: requestKeys.lists() })
    },
  })
}
