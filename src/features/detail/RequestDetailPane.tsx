import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { isApiError } from '../../api/client'
import { useUpdateRequest } from '../../api/hooks/mutations'
import { usePeopleById, useRequestDetail } from '../../api/hooks/queries'
import { Avatar } from '../../components/Avatar'
import { CategoryChip, StatusChip, UrgencyChip } from '../../components/Chips'
import { RetryCard } from '../../components/RetryCard'
import type { LegalRequest, Message, Person } from '../../domain/schemas'
import { CHANNEL_LABELS, DEPARTMENT_LABELS } from '../../domain/values'
import { formatFullTime } from '../../lib/format'
import { sanitizeHtml } from '../../lib/sanitize'
import type { OpenRequestState } from '../inbox/RequestListPane'
import type { ViewId } from '../inbox/views'

/**
 * The middle pane: the request, its metadata and its thread. Inline editing
 * of the metadata (requirement D2) arrives in the next milestone.
 */
export function RequestDetailPane({ requestId, viewId }: { requestId?: string; viewId: ViewId }) {
  return (
    <section aria-label="Request" className="flex min-w-0 flex-1 flex-col bg-canvas">
      {requestId ? (
        <RequestDetail requestId={requestId} viewId={viewId} />
      ) : (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-fg-muted">
          <p>Select a request from the list to read it.</p>
        </div>
      )}
    </section>
  )
}

function RequestDetail({ requestId, viewId }: { requestId: string; viewId: ViewId }) {
  const { data, isPending, isError, error, refetch } = useRequestDetail(requestId)
  const { data: people } = usePeopleById()
  const { mutate: updateRequest } = useUpdateRequest()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const markedRead = useRef(new Set<string>())
  const location = useLocation()
  const keepListFocus = (location.state as OpenRequestState | null)?.keepListFocus === true

  const request = data?.request

  // Opening a request moves focus to its heading, so screen readers announce it.
  // Moving through the list with j and k leaves focus in the list instead.
  useEffect(() => {
    if (request?.id === requestId && !keepListFocus) headingRef.current?.focus()
  }, [request?.id, requestId, keepListFocus])

  // Opening a request marks it read, once.
  useEffect(() => {
    if (request?.isUnread && !markedRead.current.has(request.id)) {
      markedRead.current.add(request.id)
      updateRequest({ id: request.id, patch: { isUnread: false } })
    }
  }, [request?.id, request?.isUnread, updateRequest])

  useEffect(() => {
    if (!request) return
    document.title = `${request.subject} · Docket`
    return () => {
      document.title = 'Docket'
    }
  }, [request])

  if (isPending) return <DetailSkeleton />

  if (isError) {
    if (isApiError(error) && error.code === 'not_found') {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="font-medium">This request doesn’t exist.</p>
          <Link to={`/${viewId}`} className="text-accent underline underline-offset-2">
            Back to the list
          </Link>
        </div>
      )
    }
    return (
      <div className="p-6">
        <RetryCard
          error={error}
          onRetry={() => void refetch()}
          title="Couldn’t load this request"
        />
      </div>
    )
  }

  const { messages } = data
  const requester = people?.get(data.request.requesterId)
  const assignee = data.request.assigneeId ? people?.get(data.request.assigneeId) : undefined

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <header className="flex flex-col gap-3 border-b border-border px-6 py-4">
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
          {data.request.subject}
        </h1>
        <MetadataBar request={data.request} assignee={assignee} />
      </header>

      <ol aria-label="Thread" className="flex flex-col gap-4 px-6 py-4">
        <li>
          <OriginalMessage request={data.request} requester={requester} />
        </li>
        {messages.map((message) => (
          <li key={message.id}>
            <ThreadMessage message={message} author={people?.get(message.authorId)} />
          </li>
        ))}
      </ol>
    </div>
  )
}

function MetadataBar({
  request,
  assignee,
}: {
  request: LegalRequest
  assignee: Person | undefined
}) {
  return (
    <dl className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <div className="flex items-center gap-1.5">
        <dt className="text-fg-muted">Status</dt>
        <dd>
          <StatusChip status={request.status} />
        </dd>
      </div>
      <div className="flex items-center gap-1.5">
        <dt className="text-fg-muted">Category</dt>
        <dd>
          <CategoryChip category={request.category} />
        </dd>
      </div>
      <div className="flex items-center gap-1.5">
        <dt className="text-fg-muted">Urgency</dt>
        <dd>
          <UrgencyChip urgency={request.urgency} />
        </dd>
      </div>
      <div className="flex items-center gap-1.5">
        <dt className="text-fg-muted">Assignee</dt>
        <dd>{assignee?.name ?? 'Unassigned'}</dd>
      </div>
      <div className="flex items-center gap-1.5">
        <dt className="text-fg-muted">Due</dt>
        <dd>
          <time dateTime={request.dueAt}>{formatFullTime(request.dueAt)}</time>
        </dd>
      </div>
    </dl>
  )
}

function MessageHeader({
  person,
  sentAt,
  detail,
}: {
  person: Person | undefined
  sentAt: string
  detail?: string
}) {
  return (
    <header className="flex items-center gap-2">
      <Avatar person={person} />
      <span className="flex min-w-0 flex-col">
        <span className="font-medium">{person?.name ?? 'Unknown'}</span>
        {detail && <span className="text-xs text-fg-muted">{detail}</span>}
      </span>
      <time dateTime={sentAt} className="ml-auto shrink-0 text-xs text-fg-muted">
        {formatFullTime(sentAt)}
      </time>
    </header>
  )
}

function OriginalMessage({
  request,
  requester,
}: {
  request: LegalRequest
  requester: Person | undefined
}) {
  const department = requester ? DEPARTMENT_LABELS[requester.department] : undefined
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border bg-raised p-4">
      <MessageHeader
        person={requester}
        sentAt={request.receivedAt}
        detail={[department, `via ${CHANNEL_LABELS[request.channel]}`].filter(Boolean).join(' · ')}
      />
      {/* Plain text from the requester, rendered as text, never as HTML. */}
      <p className="whitespace-pre-line">{request.body}</p>
      {request.attachments.length > 0 && (
        <ul aria-label="Attachments" className="flex flex-wrap gap-2">
          {request.attachments.map((file) => (
            <li
              key={file.id}
              className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
            >
              {file.name}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

function ThreadMessage({ message, author }: { message: Message; author: Person | undefined }) {
  const isNote = message.kind === 'note'
  return (
    <article
      className={`flex flex-col gap-3 rounded-lg border p-4 ${
        isNote ? 'border-warning/40 bg-warning-soft' : 'border-border bg-raised'
      }`}
    >
      <MessageHeader
        person={author}
        sentAt={message.sentAt}
        detail={isNote ? 'Internal note · not sent to the requester' : 'Reply'}
      />
      <div
        className="flex flex-col gap-2"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(message.bodyHtml) }}
      />
    </article>
  )
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading request" className="flex flex-col gap-4 px-6 py-4">
      <span className="h-6 w-2/3 animate-pulse rounded-sm bg-surface" />
      <span className="h-4 w-1/2 animate-pulse rounded-sm bg-surface" />
      <span className="h-32 w-full animate-pulse rounded-lg bg-surface" />
      <span className="h-24 w-full animate-pulse rounded-lg bg-surface" />
    </div>
  )
}
