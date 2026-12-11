import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { SortOrder } from '../../api/contract'
import { parseSort, writeSort } from './sort'

/** The list sort order, read from and written to the URL. */
export function useListSort() {
  const [searchParams, setSearchParams] = useSearchParams()
  const sort = useMemo(() => parseSort(searchParams), [searchParams])
  const setSort = useCallback(
    (next: SortOrder) => setSearchParams((current) => writeSort(current, next)),
    [setSearchParams],
  )
  return { sort, setSort }
}
