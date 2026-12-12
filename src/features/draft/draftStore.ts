/**
 * AI drafts, one per request, kept in memory for the visit.
 *
 * A draft is generated when its request is opened, so the reviewer sees it
 * stream. A finished draft stays cached, so returning to the request shows it
 * at once. Leaving a request while its draft is still streaming cancels that
 * stream, so moving quickly through the list does not leave many running.
 *
 * Failures follow the PRD: a draft that fails to start offers Retry and
 * "Write it myself"; one that drops partway keeps its text, marked
 * incomplete, with Continue and Discard.
 */
import { useEffect } from 'react'
import { create } from 'zustand'
import { isAbortError, isApiError } from '../../api/client'
import { streamDraft } from '../../api/drafts'
import type { Confidence, DraftState, DraftTone } from '../../domain/values'
import { hasSavedReply } from './replyStorage'

export interface DraftEntry {
  requestId: string
  tone: DraftTone
  state: DraftState
  /** Set once the stream's first event arrives. */
  draftId?: string
  confidence?: Confidence
  reason?: string
  sources: string[]
  /** The text so far; may be partial unless state is "ready". */
  text: string
  /** True when the stream dropped partway, so the text is incomplete. */
  incomplete: boolean
  /** Why the draft failed, when state is "failed". */
  error?: string
  /** When the current stream started, for the "Still working" message. */
  startedAt: number
}

interface DraftStoreState {
  drafts: Record<string, DraftEntry>
  /** Requests where the lawyer chose to write the reply without a draft. */
  writingOwn: Record<string, true>
  generate: (requestId: string, tone?: DraftTone) => void
  /** Resume a draft that dropped partway, after the text already received. */
  resume: (requestId: string) => void
  stop: (requestId: string) => void
  /** Drop the draft (stopping it if needed) and write the reply by hand. */
  writeOwn: (requestId: string) => void
  /** Cancel a draft that is still streaming and forget it; finished drafts stay. */
  abandon: (requestId: string) => void
}

/** Abort controllers for running streams. Not state: nothing renders from them. */
const running = new Map<string, AbortController>()

export const useDraftStore = create<DraftStoreState>()((set, get) => {
  const update = (requestId: string, controller: AbortController, change: Partial<DraftEntry>) => {
    // Ignore events from a stream that has been replaced, stopped or abandoned.
    if (running.get(requestId) !== controller) return
    set((state) => {
      const entry = state.drafts[requestId]
      return entry ? { drafts: { ...state.drafts, [requestId]: { ...entry, ...change } } } : state
    })
  }

  /** Stream into an entry, starting after the text it already has. */
  const run = (entry: DraftEntry) => {
    const { requestId } = entry
    running.get(requestId)?.abort()
    const controller = new AbortController()
    running.set(requestId, controller)
    set((state) => ({
      drafts: { ...state.drafts, [requestId]: entry },
      writingOwn: withoutKey(state.writingOwn, requestId),
    }))

    let text = entry.text
    streamDraft(requestId, {
      tone: entry.tone,
      from: entry.text.length,
      signal: controller.signal,
      onEvent: (event) => {
        if (event.type === 'start') {
          const { draftId, confidence, reason, sources } = event
          update(requestId, controller, { draftId, confidence, reason, sources })
        } else if (event.type === 'delta') {
          text += event.text
          update(requestId, controller, { text })
        }
      },
    })
      .then((end) => {
        update(
          requestId,
          controller,
          end === 'done'
            ? { state: 'ready' }
            : { state: 'failed', incomplete: true, error: 'The draft stopped arriving.' },
        )
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        update(requestId, controller, {
          state: 'failed',
          // A failed resume keeps its partial text, so it is still incomplete.
          incomplete: text.length > 0,
          error: isApiError(error) ? error.message : 'The draft could not be generated.',
        })
      })
      .finally(() => {
        if (running.get(requestId) === controller) running.delete(requestId)
      })
  }

  const cancel = (requestId: string) => {
    const controller = running.get(requestId)
    running.delete(requestId)
    controller?.abort()
  }

  return {
    drafts: {},
    writingOwn: {},

    generate: (requestId, tone = 'default') => {
      run({
        requestId,
        tone,
        state: 'streaming',
        sources: [],
        text: '',
        incomplete: false,
        startedAt: Date.now(),
      })
    },

    resume: (requestId) => {
      const entry = get().drafts[requestId]
      if (!entry?.incomplete) return
      run({
        ...entry,
        state: 'streaming',
        incomplete: false,
        error: undefined,
        startedAt: Date.now(),
      })
    },

    stop: (requestId) => {
      const controller = running.get(requestId)
      if (!controller) return
      update(requestId, controller, { state: 'stopped' })
      cancel(requestId)
    },

    writeOwn: (requestId) => {
      cancel(requestId)
      set((state) => ({
        drafts: withoutKey(state.drafts, requestId),
        writingOwn: { ...state.writingOwn, [requestId]: true },
      }))
    },

    abandon: (requestId) => {
      if (!running.has(requestId)) return
      cancel(requestId)
      set((state) => ({ drafts: withoutKey(state.drafts, requestId) }))
    },
  }
})

function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  if (!(key in record)) return record
  const { [key]: _removed, ...rest } = record
  return rest
}

/**
 * The draft for a request, generated the first time the request is opened
 * unless the lawyer chose to write the reply themselves, or has an unsent
 * reply saved for it, which is restored instead.
 */
export function useDraft(requestId: string | undefined) {
  const draft = useDraftStore((state) => (requestId ? state.drafts[requestId] : undefined))
  const writingOwn = useDraftStore((state) =>
    requestId ? state.writingOwn[requestId] === true : false,
  )

  useEffect(() => {
    if (!requestId) return
    const store = useDraftStore.getState()
    if (store.drafts[requestId] || store.writingOwn[requestId]) return
    if (hasSavedReply(requestId)) store.writeOwn(requestId)
    else store.generate(requestId)
  }, [requestId])

  // Cancel a stream still running when the request is left.
  useEffect(() => {
    if (!requestId) return
    return () => useDraftStore.getState().abandon(requestId)
  }, [requestId])

  return { draft, writingOwn }
}
