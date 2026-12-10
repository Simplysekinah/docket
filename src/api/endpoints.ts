/**
 * One typed function per endpoint. Components never call these directly:
 * they go through TanStack Query hooks (added in the next step).
 */
import { LegalRequestSchema } from '../domain/schemas'
import { apiRequest } from './client'
import {
  BulkPatchResponseSchema,
  NewMessageResponseSchema,
  PeopleResponseSchema,
  PoliciesResponseSchema,
  RequestDetailResponseSchema,
  RequestListResponseSchema,
  type NewMessage,
  type RequestListParams,
  type RequestPatch,
} from './contract'

export function toQueryString(params: RequestListParams): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue
    if (Array.isArray(value)) {
      if (value.length > 0) search.set(key, value.join(','))
    } else {
      search.set(key, String(value))
    }
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

const path = (id: string) => `/requests/${encodeURIComponent(id)}`

export const api = {
  listRequests: (params: RequestListParams = {}, signal?: AbortSignal) =>
    apiRequest(`/requests${toQueryString(params)}`, RequestListResponseSchema, { signal }),

  getRequest: (id: string, signal?: AbortSignal) =>
    apiRequest(path(id), RequestDetailResponseSchema, { signal }),

  updateRequest: (id: string, patch: RequestPatch) =>
    apiRequest(path(id), LegalRequestSchema, { method: 'PATCH', body: patch }),

  bulkUpdateRequests: (ids: string[], patch: RequestPatch) =>
    apiRequest('/requests/bulk', BulkPatchResponseSchema, {
      method: 'POST',
      body: { ids, patch },
    }),

  addMessage: (id: string, message: NewMessage) =>
    apiRequest(`${path(id)}/messages`, NewMessageResponseSchema, { method: 'POST', body: message }),

  listPeople: (signal?: AbortSignal) => apiRequest('/people', PeopleResponseSchema, { signal }),

  listPolicies: (signal?: AbortSignal) =>
    apiRequest('/policies', PoliciesResponseSchema, { signal }),
}
