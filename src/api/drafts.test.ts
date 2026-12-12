import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getDb, resetDb } from '../mocks/db'
import { toWordChunks } from '../mocks/draftStream'
import { handlers } from '../mocks/handlers'
import { DEFAULT_MOCK_SETTINGS, setMockSettings } from '../mocks/settings'
import { isApiError } from './client'
import type { DraftStreamEvent } from './contract'
import { streamDraft } from './drafts'

const server = setupServer(...handlers)
const FAST = { draftMinWordsPerSecond: 100_000, draftMaxWordsPerSecond: 100_000 }

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  setMockSettings({ minLatencyMs: 0, maxLatencyMs: 0, failureRate: 0, draftDropRate: 0, ...FAST })
  await resetDb(new Date())
})
afterEach(() => setMockSettings(DEFAULT_MOCK_SETTINGS))

async function scriptFor(id: string) {
  const script = await (await getDb()).get('draftScripts', id)
  if (!script) throw new Error(`No script for ${id}`)
  return script
}

describe('toWordChunks', () => {
  it('splits into words that join back into the original text', () => {
    const text = 'Hi Ada,\n\nYes. Please sign it.  Thanks'
    const chunks = toWordChunks(text)
    expect(chunks.join('')).toBe(text)
    expect(chunks).toContain('Yes. ')
  })
})

describe('streamDraft', () => {
  it('streams the start event, then the text in pieces, then done', async () => {
    const script = await scriptFor('req_0001')
    const events: DraftStreamEvent[] = []
    const end = await streamDraft('req_0001', { onEvent: (event) => events.push(event) })

    expect(end).toBe('done')
    expect(events[0]).toMatchObject({
      type: 'start',
      confidence: script.confidence,
      reason: script.reason,
      sources: script.sources,
    })
    expect(events.at(-1)).toEqual({ type: 'done' })
    const text = events.map((event) => (event.type === 'delta' ? event.text : '')).join('')
    expect(text).toBe(script.text)
  })

  it('arrives in several pieces at the real speed', async () => {
    setMockSettings({ draftMinWordsPerSecond: 400, draftMaxWordsPerSecond: 400 })
    let deltas = 0
    await streamDraft('req_0002', {
      onEvent: (event) => {
        if (event.type === 'delta') deltas++
      },
    })
    expect(deltas).toBeGreaterThan(3)
  })

  it('resumes from an offset, sending only the rest of the text', async () => {
    const script = await scriptFor('req_0005')
    const from = Math.floor(script.text.length / 2)
    let text = ''
    const end = await streamDraft('req_0005', {
      from,
      onEvent: (event) => {
        if (event.type === 'delta') text += event.text
      },
    })
    expect(end).toBe('done')
    expect(script.text.slice(0, from) + text).toBe(script.text)
  })

  it('reports a dropped stream, keeping what arrived', async () => {
    setMockSettings({ draftDropRate: 1 })
    const script = await scriptFor('req_0003')
    let text = ''
    const end = await streamDraft('req_0003', {
      onEvent: (event) => {
        if (event.type === 'delta') text += event.text
      },
    })
    expect(end).toBe('dropped')
    expect(text.length).toBeGreaterThan(0)
    expect(script.text.startsWith(text)).toBe(true)
    expect(text.length).toBeLessThan(script.text.length)
  })

  it('fails to start with an ApiError when the server fails or the request is unknown', async () => {
    await expect(streamDraft('req_9999', { onEvent: () => {} })).rejects.toSatisfy(
      (error) => isApiError(error) && error.code === 'not_found',
    )
    setMockSettings({ failureRate: 1 })
    await expect(streamDraft('req_0001', { onEvent: () => {} })).rejects.toSatisfy(
      (error) => isApiError(error) && error.code === 'network_failure',
    )
  })

  it('stops when cancelled', async () => {
    setMockSettings({ draftMinWordsPerSecond: 20, draftMaxWordsPerSecond: 20 })
    const controller = new AbortController()
    const promise = streamDraft('req_0004', {
      signal: controller.signal,
      onEvent: (event) => {
        if (event.type === 'delta') controller.abort()
      },
    })
    await expect(promise).rejects.toHaveProperty('name', 'AbortError')
  })
})
