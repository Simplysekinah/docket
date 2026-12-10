import { QueryClient } from '@tanstack/react-query'
import { isApiError } from './client'

/** Retry only failures that a retry could fix: dropped or simulated network errors. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return isApiError(error) && error.code === 'network_failure' && failureCount < 2
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetry,
        // An inbox should not reshuffle itself because the window regained focus.
        refetchOnWindowFocus: false,
      },
      mutations: {
        // Writes are never retried automatically: the user decides, via the error toast.
        retry: false,
      },
    },
  })
}
