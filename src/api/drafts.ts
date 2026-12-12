/**
 * Reads an AI draft stream (requirement A1). Each line is validated against
 * the contract, and each event is handed to the caller as it arrives, so the
 * draft can appear word by word.
 */
import type { DraftTone } from '../domain/values'
import { ApiError, apiFetch, errorFromResponse, isAbortError } from './client'
import { DraftStreamEventSchema, type DraftStreamEvent } from './contract'

export interface StreamDraftOptions {
  tone?: DraftTone
  /** Resume after this many characters, to continue a dropped draft. */
  from?: number
  signal?: AbortSignal
  onEvent: (event: DraftStreamEvent) => void
}

/** "done" when the stream finished, "dropped" when it ended early. */
export type StreamEnd = 'done' | 'dropped'

function parseLine(line: string): DraftStreamEvent {
  try {
    return DraftStreamEventSchema.parse(JSON.parse(line))
  } catch {
    throw new ApiError('server_error', 'The draft arrived in an unexpected shape.', 200)
  }
}

export async function streamDraft(
  requestId: string,
  { tone = 'default', from = 0, signal, onEvent }: StreamDraftOptions,
): Promise<StreamEnd> {
  const search = new URLSearchParams()
  if (tone !== 'default') search.set('tone', tone)
  if (from > 0) search.set('from', String(from))
  const query = search.size > 0 ? `?${search}` : ''
  const response = await apiFetch(`/drafts/${encodeURIComponent(requestId)}/stream${query}`, {
    signal,
  })
  if (!response.ok) throw await errorFromResponse(response)
  if (!response.body) throw new ApiError('server_error', 'The draft stream was empty.', 200)

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let finished = false

  const handle = (line: string) => {
    if (!line.trim()) return
    const event = parseLine(line)
    if (event.type === 'done') finished = true
    onEvent(event)
  }

  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      lines.forEach(handle)
    }
    handle(buffer)
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error
    if (error instanceof ApiError) throw error
    // The connection broke partway: whatever arrived is kept by the caller.
    return 'dropped'
  }
  return finished ? 'done' : 'dropped'
}
