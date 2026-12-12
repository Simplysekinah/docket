/**
 * Scripted AI drafts (the default mode): the seeded reply for a request,
 * streamed word by word like a real model at 20 to 40 words per second, with
 * small pauses at the ends of sentences. Settings can make it faster for
 * tests, or drop the stream partway to show that failure state.
 */
import { delay } from 'msw'
import type { DraftStreamEvent } from '../api/contract'
import type { DraftScript } from './seed/generate'
import { getMockSettings } from './settings'

/** Below this many milliseconds, words are sent together instead of waiting. */
const MIN_WAIT_MS = 16

/** Split text into words, each keeping the whitespace that follows it. */
export function toWordChunks(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? []
}

const encoder = new TextEncoder()
const line = (event: DraftStreamEvent) => encoder.encode(`${JSON.stringify(event)}\n`)

export function streamDraftScript(
  script: DraftScript,
  { from = 0, random = Math.random }: { from?: number; random?: () => number } = {},
) {
  const settings = getMockSettings()
  const { draftMinWordsPerSecond: min, draftMaxWordsPerSecond: max } = settings
  const wordsPerSecond = min + random() * (max - min)
  const msPerWord = 1000 / wordsPerSecond
  const words = toWordChunks(script.text.slice(from))
  const dropAt =
    random() < settings.draftDropRate
      ? Math.floor(words.length * (0.3 + random() * 0.4))
      : undefined
  let cancelled = false

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(
        line({
          type: 'start',
          draftId: `drf_${script.requestId}_${Date.now().toString(36)}`,
          confidence: script.confidence,
          reason: script.reason,
          sources: script.sources,
        }),
      )

      let batch = ''
      let owedMs = 0
      for (const [index, word] of words.entries()) {
        if (cancelled) return
        if (index === dropAt) {
          // End without "done": the client treats this as a dropped stream.
          if (batch) controller.enqueue(line({ type: 'delta', text: batch }))
          controller.close()
          return
        }
        batch += word
        owedMs += msPerWord
        // A short, speed-scaled pause after a sentence or paragraph.
        if (/[.?!:]\s*$|\n/.test(word)) owedMs += (120 + random() * 230) * (30 / wordsPerSecond)
        if (owedMs >= MIN_WAIT_MS) {
          controller.enqueue(line({ type: 'delta', text: batch }))
          batch = ''
          await delay(owedMs)
          owedMs = 0
        }
      }
      if (cancelled) return
      if (batch) controller.enqueue(line({ type: 'delta', text: batch }))
      controller.enqueue(line({ type: 'done' }))
      controller.close()
    },
    cancel() {
      cancelled = true
    },
  })
}
