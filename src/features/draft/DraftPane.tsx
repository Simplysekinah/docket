import type { Confidence } from '../../domain/values'
import { CONFIDENCE_LABELS } from '../../domain/values'
import { useDraft, useDraftStore, type DraftEntry } from './draftStore'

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

function Draft({ draft }: { draft: DraftEntry }) {
  const generate = useDraftStore((state) => state.generate)
  const stop = useDraftStore((state) => state.stop)
  const streaming = draft.state === 'streaming'
  const waiting = streaming && draft.confidence === undefined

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

      {waiting ? (
        <>
          <p className="text-sm text-fg-muted">Drafting a reply…</p>
          <DraftSkeleton />
        </>
      ) : (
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
        </div>
      )}

      {streaming && (
        <div>
          <button type="button" onClick={() => stop(draft.requestId)} className={buttonClass}>
            Stop
          </button>
        </div>
      )}

      {draft.state === 'stopped' && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p className="text-fg-muted">Stopped. This draft is incomplete.</p>
          <button
            type="button"
            onClick={() => generate(draft.requestId, draft.tone)}
            className={buttonClass}
          >
            Generate again
          </button>
        </div>
      )}

      {draft.state === 'failed' && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p className="text-danger">
            {draft.incomplete ? 'The draft stopped partway.' : 'Couldn’t generate a draft.'}{' '}
            {draft.error}
          </p>
          <button
            type="button"
            onClick={() => generate(draft.requestId, draft.tone)}
            className={buttonClass}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * The right pane: the AI draft for the open request, streamed word by word
 * (requirement A1) with its confidence and reason (requirement A4). The reply
 * editor and approve, edit and discard arrive in the next steps.
 */
export function DraftPane({ requestId }: { requestId?: string }) {
  const draft = useDraft(requestId)

  return (
    <aside
      aria-labelledby="draft-pane-heading"
      className="hidden w-[420px] shrink-0 flex-col gap-3 overflow-hidden border-l border-border bg-surface p-4 xl:flex"
    >
      <h2 id="draft-pane-heading" className="text-lg font-semibold">
        AI draft
      </h2>
      {!requestId && <p className="text-fg-muted">Open a request to see its AI draft.</p>}
      {requestId && !draft && <DraftSkeleton />}
      {draft && <Draft draft={draft} />}
      {/* Announced once when the draft finishes, never word by word. */}
      <output aria-live="polite" className="sr-only">
        {draft?.state === 'ready' ? 'Draft ready' : ''}
      </output>
    </aside>
  )
}
