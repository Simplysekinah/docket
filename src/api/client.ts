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
  let response: Response
  try {
    response = await fetch(new URL(`${API_BASE}${path}`, baseUrl()), {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    // Let cancellations through untouched so TanStack Query can ignore them.
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('network_failure', 'Could not reach the server. Check your connection.', 0)
  }

  const json: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    const parsed = ApiErrorBodySchema.safeParse(json)
    if (parsed.success) {
      throw new ApiError(parsed.data.error.code, parsed.data.error.message, response.status)
    }
    throw new ApiError(
      'server_error',
      `Request failed with status ${response.status}`,
      response.status,
    )
  }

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
