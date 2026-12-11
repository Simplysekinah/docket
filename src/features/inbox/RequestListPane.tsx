import { useLocation, useNavigate } from 'react-router'
import { usePeopleById, useRequestList } from '../../api/hooks/queries'
import { RetryCard } from '../../components/RetryCard'
import { FilterBar } from './FilterBar'
import { countActiveFilters, listParamsFor } from './filters'
import { RequestListbox } from './RequestListbox'
import { SortMenu } from './SortMenu'
import { useListFilters } from './useListFilters'
import { useListSort } from './useListSort'
import type { InboxView } from './views'

/** Navigation state that tells the detail pane to leave focus in the list. */
export interface OpenRequestState {
  keepListFocus?: boolean
}

/** The left pane: header, states, and the virtualised list. */
export function RequestListPane({ view, selectedId }: { view: InboxView; selectedId?: string }) {
  const { filters, setFilters, clearFilters } = useListFilters()
  const { sort, setSort } = useListSort()
  const filtered = listParamsFor(view, filters)
  const params = filtered && { ...filtered, sort }
  const isFiltered = countActiveFilters(filters) > 0
  const query = useRequestList(params ?? view.params, { enabled: params !== null })
  // Filters that cannot match anything in this view need no request.
  const impossible = params === null
  const data = impossible ? { items: [], total: 0 } : query.data
  const { isError, error, refetch } = query
  const isPending = !impossible && query.isPending
  const { data: people } = usePeopleById()
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <section
      id="request-list"
      aria-labelledby="request-list-heading"
      className="flex w-[360px] shrink-0 flex-col border-r border-border bg-canvas"
    >
      <header className="flex items-baseline justify-between border-b border-border px-4 py-3">
        <h2 id="request-list-heading" className="text-lg font-semibold">
          {view.label}
        </h2>
        <span className="flex items-baseline gap-1">
          {data && (
            <span className="text-sm text-fg-muted tabular-nums">
              {data.total} {data.total === 1 ? 'request' : 'requests'}
            </span>
          )}
          <SortMenu sort={sort} onChange={setSort} />
        </span>
      </header>

      <FilterBar view={view} filters={filters} onChange={setFilters} onClear={clearFilters} />

      {isError && (
        <div className="p-3">
          <RetryCard
            error={error}
            onRetry={() => void refetch()}
            title={data ? 'Couldn’t refresh the list' : 'Couldn’t load requests'}
          />
        </div>
      )}

      {isPending && <ListSkeleton />}

      {data && data.items.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
          {isFiltered ? (
            <>
              <p className="font-medium">No results</p>
              <p className="text-fg-muted">No requests in {view.label} match these filters.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-md border border-border-strong bg-raised px-3 py-1 text-sm font-medium hover:bg-surface"
              >
                Clear filters
              </button>
            </>
          ) : (
            <p className="text-fg-muted">{view.emptyMessage}</p>
          )}
        </div>
      )}

      {data && data.items.length > 0 && (
        <RequestListbox
          items={data.items}
          peopleById={people}
          selectedId={selectedId}
          label={`${view.label} requests`}
          onOpen={(requestId, { keepFocus }) => {
            const state: OpenRequestState = { keepListFocus: keepFocus }
            // Keep the query string, so filters survive opening a request.
            void navigate(
              { pathname: `/${view.id}/${requestId}`, search: location.search },
              { state },
            )
          }}
        />
      )}
    </section>
  )
}

function ListSkeleton() {
  return (
    <ul aria-busy="true" aria-label="Loading requests">
      {Array.from({ length: 8 }, (_, index) => (
        <li key={index} className="flex flex-col gap-2 border-b border-border px-4 py-3">
          <span className="h-3.5 w-1/3 animate-pulse rounded-sm bg-surface" />
          <span className="h-3.5 w-4/5 animate-pulse rounded-sm bg-surface" />
          <span className="h-3 w-full animate-pulse rounded-sm bg-surface" />
        </li>
      ))}
    </ul>
  )
}
