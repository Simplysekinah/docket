// @vitest-environment jsdom
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setupServer } from 'msw/node'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { resetDb } from '../mocks/db'
import { handlers } from '../mocks/handlers'
import { DEFAULT_MOCK_SETTINGS, setMockSettings } from '../mocks/settings'
import { stubLayout } from '../test/layout'
import { routes } from './routes'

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
  queryClient.setDefaultOptions({ queries: { retry: false } })
})
afterEach(() => {
  restoreLayout()
  queryClient.clear()
  setMockSettings(DEFAULT_MOCK_SETTINGS)
})

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const inboxList = () => screen.findByRole('listbox', { name: 'Inbox requests' })

describe('AppShell', () => {
  it('redirects / to the inbox and shows seeded requests', async () => {
    const router = renderAt('/')
    const list = await inboxList()
    expect(router.state.location.pathname).toBe('/inbox')
    expect(within(list).getAllByRole('option').length).toBeGreaterThan(5)
    expect(screen.getByText(/Demo data, not legal advice/)).toBeTruthy()
  })

  it('opens a request from the list, focuses its heading and marks it read', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox')
    const list = await inboxList()
    const firstRow = within(list).getAllByRole('option')[0]
    if (!firstRow) throw new Error('Expected at least one row')
    expect(within(firstRow).getByText('Unread')).toBeTruthy()

    await user.click(firstRow)

    const heading = await screen.findByRole('heading', { level: 1 })
    expect(router.state.location.pathname).toMatch(/^\/inbox\/req_\d{4}$/)
    await waitFor(() => expect(document.activeElement).toBe(heading))
    expect(firstRow.getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(within(firstRow).queryByText('Unread')).toBeNull())
    expect(screen.getByRole('list', { name: 'Thread' })).toBeTruthy()
  })

  it('opens a request directly from its URL', async () => {
    renderAt('/waiting/req_1000')
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy()
    expect(
      await screen.findByRole('listbox', { name: 'Waiting on requester requests' }),
    ).toBeTruthy()
  })

  it('switches views from the sidebar', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox')
    await inboxList()
    await user.click(screen.getByRole('link', { name: /Waiting on requester/ }))
    expect(
      await screen.findByRole('listbox', { name: 'Waiting on requester requests' }),
    ).toBeTruthy()
    expect(router.state.location.pathname).toBe('/waiting')
  })

  it('explains a request id that does not exist', async () => {
    renderAt('/inbox/req_9999')
    expect(await screen.findByText('This request doesn’t exist.')).toBeTruthy()
  })

  it('shows not found for an unknown view', async () => {
    renderAt('/nowhere')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy()
  })

  it('shows a retry card when the list fails, and recovers', async () => {
    const user = userEvent.setup()
    setMockSettings({ failureRate: 1 })
    renderAt('/inbox')
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Couldn’t load requests')).toBeTruthy()

    setMockSettings({ failureRate: 0 })
    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await inboxList()).toBeTruthy()
  })
})
