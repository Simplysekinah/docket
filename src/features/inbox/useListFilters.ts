import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { EMPTY_FILTERS, parseFilters, writeFilters, type ListFilters } from './filters'

/**
 * The list filters, read from and written to the URL. Each change adds a
 * history entry, so the back button undoes a filter.
 */
export function useListFilters() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(searchParams), [searchParams])

  const setFilters = useCallback(
    (update: (current: ListFilters) => ListFilters) => {
      setSearchParams((current) => writeFilters(current, update(parseFilters(current))))
    },
    [setSearchParams],
  )

  const clearFilters = useCallback(() => setFilters(() => EMPTY_FILTERS), [setFilters])

  return { filters, setFilters, clearFilters }
}
