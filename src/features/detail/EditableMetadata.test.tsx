// @vitest-environment jsdom
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { api } from '../../api/endpoints'
import { createQueryClient } from '../../api/queryClient'
import { routes } from '../../app/routes'
import { resetDb } from '../../mocks/db'
import { handlers } from '../../mocks/handlers'
import { DEFAULT_MOCK_SETTINGS, setMockSettings } from '../../mocks/settings'
import { stubLayout } from '../../test/layout'
import { VIEWS } from '../inbox/views'

const server = setupServer(...handlers)
let queryClient: QueryClient
let restoreLayout: () => void

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  restoreLayout = stubLayout()
  setMockSettings({ minLatencyMs: 0, maxLatencyMs: 0, failureRate: 0 })
  await resetDb(new Date())
  queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false }, mutations: { retry: false } })
})
afterEach(() => {
  server.resetHandlers()
  restoreLayout()
  queryClient.clear()
  setMockSettings(DEFAULT_MOCK_SETTINGS)
})

/** A read request in the Inbox, so opening it sends no mark-read change. */
async function readInboxRequest() {
  const { items } = await api.listRequests(VIEWS.inbox.params)
  const request = items.find((item) => !item.isUnread && item.status !== 'waiting')
  if (!request) throw new Error('Expected a read request in the Inbox')
  return request
}

async function openAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await screen.findByRole('heading', { level: 1 })
  return router
}

async function choose(user: ReturnType<typeof userEvent.setup>, field: RegExp, option: string) {
  await user.click(screen.getByRole('button', { name: field }))
  await user.click(await screen.findByRole('menuitemradio', { name: option }))
}

describe('editing request metadata', () => {
  it('changes the status at once, saves it, and drops the request from a list it no longer fits', async () => {
    const user = userEvent.setup()
    const request = await readInboxRequest()
    await openAt(`/inbox/${request.id}`)
    const { total } = await api.listRequests(VIEWS.inbox.params)
    expect(await screen.findByText(`${total} requests`)).toBeTruthy()

    await choose(user, /Change status/, 'Done')

    expect(screen.getByRole('button', { name: 'Change status, now Done' })).toBeTruthy()
    expect(await screen.findByText(`${total - 1} requests`)).toBeTruthy()
    await waitFor(async () =>
      expect((await api.getRequest(request.id)).request.status).toBe('done'),
    )
  })

  it('assigns and unassigns a lawyer', async () => {
    const user = userEvent.setup()
    const request = await readInboxRequest()
    await openAt(`/inbox/${request.id}`)

    await choose(user, /Change assignee/, 'Bisi Adeyemi')
    expect(screen.getByRole('button', { name: 'Change assignee, now Bisi Adeyemi' })).toBeTruthy()
    await waitFor(async () =>
      expect((await api.getRequest(request.id)).request.assigneeId).toBe('per_bisi'),
    )

    await choose(user, /Change assignee/, 'Unassigned')
    await waitFor(async () =>
      expect((await api.getRequest(request.id)).request.assigneeId).toBeNull(),
    )
  })

  it('changes category and urgency', async () => {
    const user = userEvent.setup()
    const request = await readInboxRequest()
    const category = request.category === 'vendor' ? 'Employment' : 'Vendor'
    const urgency = request.urgency === 'low' ? 'Urgent' : 'Low'
    await openAt(`/inbox/${request.id}`)

    await choose(user, /Change category/, category)
    await choose(user, /Change urgency/, urgency)

    expect(screen.getByRole('button', { name: `Change category, now ${category}` })).toBeTruthy()
    expect(screen.getByRole('button', { name: `Change urgency, now ${urgency}` })).toBeTruthy()
  })

  it('rolls back and explains when the save fails', async () => {
    const user = userEvent.setup()
    const request = await readInboxRequest()
    await openAt(`/inbox/${request.id}`)
    server.use(
      http.patch('*/api/requests/:id', () =>
        HttpResponse.json(
          { error: { code: 'server_error', message: 'Something went wrong' } },
          { status: 500 },
        ),
      ),
    )

    await choose(user, /Change status/, 'Done')

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      expect.stringContaining('Couldn’t save the status change, so it was undone.'),
    )
    const original = screen.getByRole('button', { name: /Change status, now/ })
    expect(original.getAttribute('aria-label')).not.toBe('Change status, now Done')
    expect((await api.getRequest(request.id)).request.status).toBe(request.status)
  })

  it('reports a failed save without waiting for the lists to refetch', async () => {
    const user = userEvent.setup()
    const request = await readInboxRequest()
    await openAt(`/inbox/${request.id}`)
    server.use(
      http.patch('*/api/requests/:id', () =>
        HttpResponse.json(
          { error: { code: 'server_error', message: 'Something went wrong' } },
          { status: 500 },
        ),
      ),
      // A list refetch that hangs must not hold back the failure message.
      http.get('*/api/requests', async () => {
        await delay('infinite')
        return HttpResponse.json({ items: [], total: 0 })
      }),
    )

    await choose(user, /Change status/, 'Done')

    expect(await screen.findByRole('alert', {}, { timeout: 2000 })).toBeTruthy()
  })
})
