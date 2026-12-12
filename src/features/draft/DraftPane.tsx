import { useEffect, useState, type ReactNode } from 'react'
import type { Confidence } from '../../domain/values'
import { CONFIDENCE_LABELS } from '../../domain/values'
import { useDraft, useDraftStore, type DraftEntry } from './draftStore'
import { ReplyEditor } from './ReplyEditor'

const CONFIDENCE_STYLES: Record<Confidence, string> = {
  high: 'bg-success-soft text-success',
  medium: 'bg-warning-soft text-warning',
  low: 'bg-danger-soft text-danger',
}

function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm px-1.5 py-px text-xs font-medium whitespace-nowrap ${CONFIDENCE_STYLES[confidence]}`}
    >
      {CONFIDENCE_LABELS[confidence]}
    </span>
  )
}

function DraftSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      <span className="h-4 w-1/3 animate-pulse rounded-sm bg-raised" />
      <span className="h-4 w-full animate-pulse rounded-sm bg-raised" />
      <span className="h-4 w-5/6 animate-pulse rounded-sm bg-raised" />
      <span className="h-4 w-2/3 animate-pulse rounded-sm bg-raised" />
    </div>
  )
}

const buttonClass =
  'rounded-md border border-border-strong bg-raised px-3 py-1 text-sm font-medium hover:bg-canvas'

/** After this long without the draft starting, offer to write the reply instead. */
export const SLOW_DRAFT_MS = 8000

/** True once a stream that started at startedAt has been waiting longer than afterMs. */
function useIsSlow(startedAt: number, waiting: boolean, afterMs: number): boolean {
  const [firedFor, setFiredFor] = useState<number | null>(null)
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(
      () => setFiredFor(startedAt),
      Math.max(0, startedAt + afterMs - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [startedAt, waiting, afterMs])
  return waiting && firedFor === startedAt
}

function Notice({ tone = 'muted', children }: { tone?: 'muted' | 'danger'; children: ReactNode }) {
  return (
    <div
      className={`flex flex-wrap items-center gap-2 text-sm ${tone === 'danger' ? 'text-danger' : 'text-fg-muted'}`}
    >
      {children}
    </div>
  )
}

function Draft({ draft, slowAfterMs }: { draft: DraftEntry; slowAfterMs: number }) {
  const generate = useDraftStore((state) => state.generate)
  const resume = useDraftStore((state) => state.resume)
  const stop = useDraftStore((state) => state.stop)
  const writeOwn = useDraftStore((state) => state.writeOwn)
  const { requestId } = draft

  const streaming = draft.state === 'streaming'
  const waiting = streaming && draft.confidence === undefined && draft.text === ''
  const slow = useIsSlow(draft.startedAt, waiting, slowAfterMs)
  const failedToStart = draft.state === 'failed' && draft.text === ''
  const showText = !waiting && !failedToStart

  const writeOwnButton = (
    <button type="button" onClick={() => writeOwn(requestId)} className={buttonClass}>
      Write it myself
    </button>
  )

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-sm border border-accent/40 px-1.5 py-px text-xs font-medium text-accent">
          AI draft
        </span>
        {draft.confidence && <ConfidenceBadge confidence={draft.confidence} />}
      </div>

      {draft.reason && (
        <p
          className={`text-sm ${
            draft.confidence === 'low'
              ? 'rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-danger'
              : 'text-fg-muted'
          }`}
        >
          {draft.confidence === 'low' && (
            <strong className="font-semibold">Check carefully: </strong>
          )}
          {draft.reason}
        </p>
      )}

      {waiting && (
        <>
          <p className="text-sm text-fg-muted">Drafting a reply…</p>
          <DraftSkeleton />
          {slow && (
            <Notice>
              <p>Still working. This is taking longer than usual.</p>
              {writeOwnButton}
            </Notice>
          )}
        </>
      )}

      {showText && (
        <div
          aria-busy={streaming}
          className="min-h-0 overflow-y-auto rounded-lg border border-border bg-raised p-4 whitespace-pre-line"
        >
          {draft.text}
          {streaming && (
            <span
              aria-hidden="true"
              className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-accent align-text-bottom"
            />
          )}
          {draft.incomplete && (
            <span className="ml-1 rounded-sm bg-warning-soft px-1.5 py-px text-xs font-medium whitespace-nowrap text-warning">
              Incomplete
            </span>
          )}
        </div>
      )}

      {streaming && !waiting && (
        <div>
          <button type="button" onClick={() => stop(requestId)} className={buttonClass}>
            Stop
          </button>
        </div>
      )}

      {draft.state === 'stopped' && (
        <Notice>
          <p>Stopped. This draft is incomplete.</p>
          <button
            type="button"
            onClick={() => generate(requestId, draft.tone)}
            className={buttonClass}
          >
            Generate again
          </button>
          {writeOwnButton}
        </Notice>
      )}

      {draft.state === 'failed' && draft.incomplete && (
        <Notice tone="danger">
          <p>The draft stopped partway. What arrived is kept above.</p>
          <button type="button" onClick={() => resume(requestId)} className={buttonClass}>
            Continue
          </button>
          <button type="button" onClick={() => writeOwn(requestId)} className={buttonClass}>
            Discard
          </button>
        </Notice>
      )}

      {failedToStart && (
        <Notice tone="danger">
          <p>Couldn’t generate a draft. {draft.error}</p>
          <button
            type="button"
            onClick={() => generate(requestId, draft.tone)}
            className={buttonClass}
          >
            Retry
          </button>
          {writeOwnButton}
        </Notice>
      )}
    </div>
  )
}

/**
 * Writing the reply without a draft. Generate draft is offered only while the
 * reply is empty, so a draft never hides text the lawyer has typed.
 */
function WriteOwn({ requestId }: { requestId: string }) {
  const generate = useDraftStore((state) => state.generate)
  const [empty, setEmpty] = useState(true)
  return (
    <div className="flex min-h-0 flex-col gap-3">
      <h3 className="text-sm font-medium">Your reply</h3>
      <ReplyEditor key={requestId} requestId={requestId} onEmptyChange={setEmpty} />
      {empty && (
        <div>
          <button type="button" onClick={() => generate(requestId)} className={buttonClass}>
            Generate draft
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * The right pane: the AI draft for the open request, streamed word by word
 * (requirement A1) with its confidence and reason (requirement A4), and the
 * failure states from the PRD: Retry or write it yourself when it cannot
 * start, Continue or Discard when it drops partway, and a "Still working"
 * notice when it is slow.
 */
export function DraftPane({
  requestId,
  slowAfterMs = SLOW_DRAFT_MS,
}: {
  requestId?: string
  /** For tests: how long before a draft that has not started counts as slow. */
  slowAfterMs?: number
}) {
  const { draft, writingOwn } = useDraft(requestId)

  return (
    <aside
      aria-labelledby="draft-pane-heading"
      className="hidden w-[420px] shrink-0 flex-col gap-3 overflow-hidden border-l border-border bg-surface p-4 xl:flex"
    >
      <h2 id="draft-pane-heading" className="text-lg font-semibold">
        AI draft
      </h2>
      {!requestId && <p className="text-fg-muted">Open a request to see its AI draft.</p>}
      {requestId && writingOwn && <WriteOwn requestId={requestId} />}
      {requestId && !writingOwn && !draft && <DraftSkeleton />}
      {draft && <Draft key={draft.requestId} draft={draft} slowAfterMs={slowAfterMs} />}
      {/* Announced once when the draft finishes, never word by word. */}
      <output aria-live="polite" className="sr-only">
        {draft?.state === 'ready' ? 'Draft ready' : ''}
      </output>
    </aside>
  )
}
