// @vitest-environment jsdom
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
import { VIEWS } from './views'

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

async function expectedTotal(params: Parameters<typeof api.listRequests>[0]) {
  return (await api.listRequests(params)).total
}

describe('list filters', () => {
  it('applies filters from the URL on load', async () => {
    renderAt('/done?category=nda&urgency=high,urgent')
    const total = await expectedTotal({
      ...VIEWS.done.params,
      category: ['nda'],
      urgency: ['high', 'urgent'],
    })
    expect(await screen.findByText(`${total} requests`)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Category: NDA/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Urgency: Urgent \+1/ })).toBeTruthy()
  })

  it('writes a filter picked from a menu into the URL and narrows the list', async () => {
    const user = userEvent.setup()
    const router = renderAt('/done')
    await screen.findByRole('listbox', { name: 'Done requests' })

    await user.click(screen.getByRole('button', { name: 'Category' }))
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Vendor' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Privacy and data' }))
    await user.keyboard('{Escape}')

    await waitFor(() => expect(router.state.location.search).toBe('?category=privacy%2Cvendor'))
    const total = await expectedTotal({ ...VIEWS.done.params, category: ['privacy', 'vendor'] })
    expect(await screen.findByText(`${total} requests`)).toBeTruthy()
  })

  it('filters by assignee, and hides that filter where the view fixes it', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox')
    await screen.findByRole('listbox', { name: 'Inbox requests' })

    await user.click(screen.getByRole('button', { name: 'Assignee' }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Unassigned' }))
    await waitFor(() => expect(router.state.location.search).toBe('?assignee=unassigned'))

    await user.click(screen.getByRole('link', { name: /Assigned to me/ }))
    await screen.findByRole('listbox', { name: 'Assigned to me requests' })
    expect(screen.queryByRole('button', { name: /Assignee/ })).toBeNull()
  })

  it('keeps filters when a request is opened', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox?urgency=urgent')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    const first = within(listbox).getAllByRole('option')[0]
    if (!first) throw new Error('Expected an urgent request')
    await user.click(first)
    expect(router.state.location.search).toBe('?urgency=urgent')
  })

  it('shows No results with a clear button, which restores the list', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox?status=done')
    expect(await screen.findByText('No results')).toBeTruthy()

    const clearButtons = screen.getAllByRole('button', { name: /Clear filters/ })
    const inState = clearButtons.at(-1)
    if (!inState) throw new Error('Expected a clear button')
    await user.click(inState)

    expect(router.state.location.search).toBe('')
    expect(await screen.findByRole('listbox', { name: 'Inbox requests' })).toBeTruthy()
  })
})
