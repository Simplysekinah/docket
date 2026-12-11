// @vitest-environment jsdom
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setupServer } from 'msw/node'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { SortOrder } from '../../api/contract'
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

async function firstIdFor(sort: SortOrder, extra = {}) {
  const { items } = await api.listRequests({ ...VIEWS.inbox.params, ...extra, sort })
  return items[0]?.id
}

const firstOptionId = (listbox: HTMLElement) =>
  within(listbox).getAllByRole('option')[0]?.id.replace('request-option-', '')

describe('sorting', () => {
  it('sorts newest first by default, with nothing in the URL', async () => {
    renderAt('/inbox')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    expect(firstOptionId(listbox)).toBe(await firstIdFor('newest'))
    expect(screen.getByRole('button', { name: 'Sort: Newest first' })).toBeTruthy()
  })

  it('changes the order from the menu and writes it to the URL', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })

    await user.click(screen.getByRole('button', { name: 'Sort: Newest first' }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Due soonest' }))

    await waitFor(() => expect(router.state.location.search).toBe('?sort=due'))
    const expected = await firstIdFor('due')
    await waitFor(() => expect(firstOptionId(listbox)).toBe(expected))
  })

  it('reads the sort from the URL alongside filters, and Clear filters keeps it', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox?category=nda&sort=oldest')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    expect(firstOptionId(listbox)).toBe(await firstIdFor('oldest', { category: ['nda'] }))

    await user.click(screen.getByRole('button', { name: /Clear filters/ }))
    await waitFor(() => expect(router.state.location.search).toBe('?sort=oldest'))
  })

  it('ignores an unknown sort in the URL', async () => {
    renderAt('/inbox?sort=random')
    await screen.findByRole('listbox', { name: 'Inbox requests' })
    expect(screen.getByRole('button', { name: 'Sort: Newest first' })).toBeTruthy()
  })
})
