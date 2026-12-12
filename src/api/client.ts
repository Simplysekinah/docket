/**
 * The low-level fetch wrapper. Every response is checked against a Zod schema,
 * and every failure becomes an ApiError with a code the UI can explain.
 */
import type { z } from 'zod'
import { API_BASE, ApiErrorBodySchema, type ApiErrorCode } from './contract'

export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode

  constructor(code: ApiErrorCode, message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/** In the browser, calls go to the page's own origin; in Node tests, to localhost. */
function baseUrl(): string {
  return globalThis.location?.origin ?? 'http://localhost'
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/** fetch() against the API, turning a failure to connect into an ApiError. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(new URL(`${API_BASE}${path}`, baseUrl()), init)
  } catch (error) {
    // Let cancellations through untouched so callers can ignore them.
    if (isAbortError(error)) throw error
    throw new ApiError('network_failure', 'Could not reach the server. Check your connection.', 0)
  }
}

/** The ApiError for a response that is not ok. */
export async function errorFromResponse(response: Response): Promise<ApiError> {
  const json: unknown = await response.json().catch(() => undefined)
  const parsed = ApiErrorBodySchema.safeParse(json)
  if (parsed.success) {
    return new ApiError(parsed.data.error.code, parsed.data.error.message, response.status)
  }
  return new ApiError(
    'server_error',
    `Request failed with status ${response.status}`,
    response.status,
  )
}

interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function apiRequest<T extends z.ZodType>(
  path: string,
  schema: T,
  { method = 'GET', body, signal }: ApiRequestOptions = {},
): Promise<z.infer<T>> {
  const response = await apiFetch(path, {
    method,
    signal,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw await errorFromResponse(response)
  const json: unknown = await response.json().catch(() => undefined)

  const parsed = schema.safeParse(json)
  if (!parsed.success) {
    throw new ApiError(
      'server_error',
      'The server sent a response in an unexpected shape.',
      response.status,
    )
  }
  return parsed.data
}
