import { Link } from 'react-router'
import { usePeopleById, useRequestList } from '../../api/hooks/queries'
import { CategoryChip, UrgencyChip } from '../../components/Chips'
import { RetryCard } from '../../components/RetryCard'
import type { LegalRequest, Person } from '../../domain/schemas'
import { formatFullTime, formatListTime, previewText } from '../../lib/format'
import type { InboxView } from './views'

/**
 * The left pane. A plain list for now; virtualised scrolling, filters, sorting
 * and keyboard navigation arrive in the next milestone.
 */
export function RequestListPane({ view, selectedId }: { view: InboxView; selectedId?: string }) {
  const { data, isPending, isError, error, refetch } = useRequestList(view.params)
  const { data: people } = usePeopleById()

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
        {data && (
          <span className="text-sm text-fg-muted tabular-nums">
            {data.total} {data.total === 1 ? 'request' : 'requests'}
          </span>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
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
          <p className="px-4 py-12 text-center text-fg-muted">{view.emptyMessage}</p>
        )}

        {data && data.items.length > 0 && (
          <ul aria-label={`${view.label} requests`}>
            {data.items.map((request) => (
              <RequestRow
                key={request.id}
                request={request}
                requester={people?.get(request.requesterId)}
                href={`/${view.id}/${request.id}`}
                selected={request.id === selectedId}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function RequestRow({
  request,
  requester,
  href,
  selected,
}: {
  request: LegalRequest
  requester: Person | undefined
  href: string
  selected: boolean
}) {
  return (
    <li className="border-b border-border">
      <Link
        to={href}
        aria-current={selected ? 'page' : undefined}
        className={`flex flex-col gap-1 px-4 py-2.5 ${
          selected ? 'bg-accent-soft' : 'hover:bg-surface'
        }`}
      >
        <span className="flex items-center gap-2">
          {request.isUnread && (
            <span className="size-2 shrink-0 rounded-full bg-accent-solid">
              <span className="sr-only">Unread</span>
            </span>
          )}
          <span className={`truncate ${request.isUnread ? 'font-semibold' : ''}`}>
            {requester?.name ?? 'Unknown sender'}
          </span>
          <time
            dateTime={request.receivedAt}
            title={formatFullTime(request.receivedAt)}
            className="ml-auto shrink-0 text-xs text-fg-muted tabular-nums"
          >
            {formatListTime(request.receivedAt)}
          </time>
        </span>
        <span className={`truncate ${request.isUnread ? 'font-semibold' : ''}`}>
          {request.subject}
        </span>
        <span className="truncate text-sm text-fg-muted">{previewText(request.body)}</span>
        <span className="flex gap-1.5">
          <CategoryChip category={request.category} />
          <UrgencyChip urgency={request.urgency} />
        </span>
      </Link>
    </li>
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
