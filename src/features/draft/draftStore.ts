/**
 * AI drafts, one per request, kept in memory for the visit.
 *
 * A draft is generated when its request is opened, so the reviewer sees it
 * stream. A finished draft stays cached, so returning to the request shows it
 * at once. Leaving a request while its draft is still streaming cancels that
 * stream, so moving quickly through the list does not leave many running.
 */
import { useEffect } from 'react'
import { create } from 'zustand'
import { isApiError, isAbortError } from '../../api/client'
import { streamDraft } from '../../api/drafts'
import type { Confidence, DraftState, DraftTone } from '../../domain/values'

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
  /** When generation started, for the "Still working" message. */
  startedAt: number
}

interface DraftStoreState {
  drafts: Record<string, DraftEntry>
  generate: (requestId: string, tone?: DraftTone) => void
  stop: (requestId: string) => void
  /** Cancel a draft that is still streaming and forget it; finished drafts stay. */
  abandon: (requestId: string) => void
}

/** Abort controllers for running streams. Not state: nothing renders from them. */
const running = new Map<string, AbortController>()

export const useDraftStore = create<DraftStoreState>()((set) => {
  const update = (requestId: string, controller: AbortController, change: Partial<DraftEntry>) => {
    // Ignore events from a stream that has been replaced, stopped or abandoned.
    if (running.get(requestId) !== controller) return
    set((state) => {
      const entry = state.drafts[requestId]
      return entry ? { drafts: { ...state.drafts, [requestId]: { ...entry, ...change } } } : state
    })
  }

  return {
    drafts: {},

    generate: (requestId, tone = 'default') => {
      running.get(requestId)?.abort()
      const controller = new AbortController()
      running.set(requestId, controller)
      set((state) => ({
        drafts: {
          ...state.drafts,
          [requestId]: {
            requestId,
            tone,
            state: 'streaming',
            sources: [],
            text: '',
            incomplete: false,
            startedAt: Date.now(),
          },
        },
      }))

      let text = ''
      streamDraft(requestId, {
        tone,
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
            error: isApiError(error) ? error.message : 'The draft could not be generated.',
          })
        })
        .finally(() => {
          if (running.get(requestId) === controller) running.delete(requestId)
        })
    },

    stop: (requestId) => {
      const controller = running.get(requestId)
      if (!controller) return
      update(requestId, controller, { state: 'stopped' })
      running.delete(requestId)
      controller.abort()
    },

    abandon: (requestId) => {
      const controller = running.get(requestId)
      if (!controller) return
      running.delete(requestId)
      controller.abort()
      set((state) => {
        const { [requestId]: _removed, ...rest } = state.drafts
        return { drafts: rest }
      })
    },
  }
})

/** The draft for a request, generated the first time the request is opened. */
export function useDraft(requestId: string | undefined): DraftEntry | undefined {
  const entry = useDraftStore((state) => (requestId ? state.drafts[requestId] : undefined))

  useEffect(() => {
    if (!requestId) return
    const store = useDraftStore.getState()
    if (!store.drafts[requestId]) store.generate(requestId)
    return () => useDraftStore.getState().abandon(requestId)
  }, [requestId])

  return entry
}
