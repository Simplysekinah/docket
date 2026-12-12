// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getDb, resetDb } from '../../mocks/db'
import { handlers } from '../../mocks/handlers'
import { DEFAULT_MOCK_SETTINGS, setMockSettings } from '../../mocks/settings'
import { DraftPane } from './DraftPane'
import { useDraftStore } from './draftStore'

const server = setupServer(...handlers)
const streamRequests: string[] = []

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes('/drafts/')) streamRequests.push(request.url)
  })
})
afterAll(() => server.close())
beforeEach(async () => {
  setMockSettings({
    minLatencyMs: 0,
    maxLatencyMs: 0,
    failureRate: 0,
    draftDropRate: 0,
    draftMinWordsPerSecond: 100_000,
    draftMaxWordsPerSecond: 100_000,
  })
  await resetDb(new Date())
  useDraftStore.setState({ drafts: {} })
  streamRequests.length = 0
})
afterEach(() => setMockSettings(DEFAULT_MOCK_SETTINGS))

async function scriptWith(confidence: 'high' | 'low') {
  const scripts = await (await getDb()).getAll('draftScripts')
  const script = scripts.find((item) => item.confidence === confidence)
  if (!script) throw new Error(`No ${confidence} draft in the seed`)
  return script
}

const draftText = (text: string) => screen.getByText((_, element) => element?.textContent === text)

describe('DraftPane', () => {
  it('asks for a request when none is open', () => {
    render(<DraftPane />)
    expect(screen.getByText('Open a request to see its AI draft.')).toBeTruthy()
  })

  it('streams the draft with its confidence and reason, then announces it once', async () => {
    const script = await scriptWith('high')
    render(<DraftPane requestId={script.requestId} />)

    expect(await screen.findByText('High confidence')).toBeTruthy()
    expect(screen.getByText('AI draft', { selector: 'span' })).toBeTruthy()
    expect(screen.getByText(script.reason)).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Draft ready'))
    expect(draftText(script.text)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull()
  })

  it('warns on a low-confidence draft', async () => {
    const script = await scriptWith('low')
    render(<DraftPane requestId={script.requestId} />)
    expect(await screen.findByText('Low confidence')).toBeTruthy()
    expect(screen.getByText('Check carefully:')).toBeTruthy()
  })

  it('stops streaming on Stop, keeps the partial text and can generate again', async () => {
    setMockSettings({ draftMinWordsPerSecond: 20, draftMaxWordsPerSecond: 20 })
    const user = userEvent.setup()
    const script = await scriptWith('high')
    render(<DraftPane requestId={script.requestId} />)

    await waitFor(() =>
      expect(useDraftStore.getState().drafts[script.requestId]?.text).not.toBe(''),
    )
    await user.click(screen.getByRole('button', { name: 'Stop' }))

    expect(await screen.findByText('Stopped. This draft is incomplete.')).toBeTruthy()
    const partial = useDraftStore.getState().drafts[script.requestId]?.text ?? ''
    expect(partial.length).toBeLessThan(script.text.length)

    setMockSettings({ draftMinWordsPerSecond: 100_000, draftMaxWordsPerSecond: 100_000 })
    await user.click(screen.getByRole('button', { name: 'Generate again' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Draft ready'))
  })

  it('shows a cached draft at once when the request is opened again', async () => {
    const script = await scriptWith('high')
    const { rerender } = render(<DraftPane requestId={script.requestId} />)
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Draft ready'))

    rerender(<DraftPane requestId="req_0002" />)
    rerender(<DraftPane requestId={script.requestId} />)
    expect(draftText(script.text)).toBeTruthy()
    // Only the first visit streamed this draft.
    expect(streamRequests.filter((url) => url.includes(`/${script.requestId}/`))).toHaveLength(1)
  })

  it('cancels a draft still streaming when the request is left', async () => {
    setMockSettings({ draftMinWordsPerSecond: 20, draftMaxWordsPerSecond: 20 })
    const script = await scriptWith('high')
    const { rerender } = render(<DraftPane requestId={script.requestId} />)
    await screen.findByText('High confidence')

    rerender(<DraftPane requestId="req_0002" />)
    expect(useDraftStore.getState().drafts[script.requestId]).toBeUndefined()
  })

  it('offers Retry when the draft cannot start', async () => {
    setMockSettings({ failureRate: 1 })
    const user = userEvent.setup()
    render(<DraftPane requestId="req_0001" />)
    expect(await screen.findByText(/Couldn’t generate a draft\./)).toBeTruthy()

    setMockSettings({ failureRate: 0 })
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Draft ready'))
  })
})
