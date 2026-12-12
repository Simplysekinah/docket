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
import { saveReply } from './replyStorage'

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
  useDraftStore.setState({ drafts: {}, writingOwn: {} })
  localStorage.clear()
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

  it('keeps a dropped draft, marked incomplete, and Continue finishes it', async () => {
    setMockSettings({ draftDropRate: 1 })
    const user = userEvent.setup()
    const script = await scriptWith('high')
    render(<DraftPane requestId={script.requestId} />)

    expect(
      await screen.findByText('The draft stopped partway. What arrived is kept above.'),
    ).toBeTruthy()
    expect(screen.getByText('Incomplete')).toBeTruthy()

    setMockSettings({ draftDropRate: 0 })
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Draft ready'))
    expect(useDraftStore.getState().drafts[script.requestId]?.text).toBe(script.text)
    expect(screen.queryByText('Incomplete')).toBeNull()
  })

  it('Discard on a dropped draft opens a blank reply, and Generate draft brings a draft back', async () => {
    setMockSettings({ draftDropRate: 1 })
    const user = userEvent.setup()
    render(<DraftPane requestId="req_0001" />)
    await user.click(await screen.findByRole('button', { name: 'Discard' }))

    const reply = screen.getByRole('textbox', { name: 'Reply' })
    expect(reply.textContent).toBe('')
    expect(screen.queryByText('Incomplete')).toBeNull()

    setMockSettings({ draftDropRate: 0 })
    await user.click(screen.getByRole('button', { name: 'Generate draft' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Draft ready'))
  })

  it('offers Write it myself when the draft cannot start, and remembers the choice', async () => {
    setMockSettings({ failureRate: 1 })
    const user = userEvent.setup()
    const { rerender } = render(<DraftPane requestId="req_0001" />)
    await user.click(await screen.findByRole('button', { name: 'Write it myself' }))
    expect(screen.getByRole('textbox', { name: 'Reply' })).toBeTruthy()

    setMockSettings({ failureRate: 0 })
    rerender(<DraftPane requestId="req_0002" />)
    rerender(<DraftPane requestId="req_0001" />)
    expect(screen.getByRole('textbox', { name: 'Reply' })).toBeTruthy()
    expect(streamRequests.filter((url) => url.includes('/req_0001/'))).toHaveLength(1)
  })

  it('says it is still working when the draft is slow, and lets the lawyer write instead', async () => {
    setMockSettings({ minLatencyMs: 3000, maxLatencyMs: 3000 })
    const user = userEvent.setup()
    render(<DraftPane requestId="req_0001" slowAfterMs={50} />)

    expect(screen.getByText('Drafting a reply…')).toBeTruthy()
    expect(await screen.findByText('Still working. This is taking longer than usual.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Write it myself' }))
    expect(screen.getByRole('textbox', { name: 'Reply' })).toBeTruthy()
    expect(useDraftStore.getState().drafts.req_0001).toBeUndefined()
  })

  it('restores an unsent reply instead of generating a draft', async () => {
    saveReply('req_0001', '<p>Half-written answer</p>')
    render(<DraftPane requestId="req_0001" />)
    const reply = await screen.findByRole('textbox', { name: 'Reply' })
    expect(reply.textContent).toBe('Half-written answer')
    expect(screen.queryByRole('button', { name: 'Generate draft' })).toBeNull()
    expect(streamRequests).toHaveLength(0)
  })
})
