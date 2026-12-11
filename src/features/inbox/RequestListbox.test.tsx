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

const activeOption = (listbox: HTMLElement) => {
  const id = listbox.getAttribute('aria-activedescendant')
  return id ? document.getElementById(id) : null
}

describe('RequestListbox', () => {
  it('renders the 900-plus done requests with fewer than 30 rows in the DOM', async () => {
    renderAt('/done')
    const listbox = await screen.findByRole('listbox', { name: 'Done requests' })
    const options = within(listbox).getAllByRole('option')
    expect(options.length).toBeGreaterThan(5)
    expect(options.length).toBeLessThan(30)
    const total = Number(options[0]?.getAttribute('aria-setsize'))
    expect(total).toBeGreaterThan(900)
    expect(screen.getByText(`${total} requests`)).toBeTruthy()
    expect(options[0]?.getAttribute('aria-posinset')).toBe('1')
  })

  it('moves the active row with arrows, Home and End', async () => {
    const user = userEvent.setup()
    renderAt('/done')
    const listbox = await screen.findByRole('listbox', { name: 'Done requests' })
    listbox.focus()

    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(activeOption(listbox)?.getAttribute('aria-posinset')).toBe('3')

    // jsdom has no real scrolling, so the far end of the list never renders
    // here; check the active id. Scrolling to it is checked in a real browser.
    const { items } = await api.listRequests(VIEWS.done.params)
    await user.keyboard('{End}')
    expect(listbox.getAttribute('aria-activedescendant')).toBe(`request-option-${items.at(-1)?.id}`)

    await user.keyboard('{Home}')
    await waitFor(() => expect(activeOption(listbox)?.getAttribute('aria-posinset')).toBe('1'))
  })

  it('opens the active row with Enter and moves focus to its heading', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    listbox.focus()

    await user.keyboard('{ArrowDown}{Enter}')

    const second = activeOption(listbox)
    const heading = await screen.findByRole('heading', { level: 1 })
    expect(router.state.location.pathname).toBe(
      `/inbox/${second?.id.replace('request-option-', '')}`,
    )
    expect(second?.getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(heading))
  })

  it('moves and opens with j and k, keeping focus in the list', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    listbox.focus()

    await user.keyboard('j')
    await screen.findByRole('heading', { level: 1 })
    const first = router.state.location.pathname
    await user.keyboard('j')
    await waitFor(() => expect(router.state.location.pathname).not.toBe(first))
    await user.keyboard('k')
    await waitFor(() => expect(router.state.location.pathname).toBe(first))
    expect(document.activeElement).toBe(listbox)
  })

  it('marks the request opened from a URL as selected and active', async () => {
    renderAt('/inbox/req_1000')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    await waitFor(() => expect(activeOption(listbox)?.id).toBe('request-option-req_1000'))
    expect(activeOption(listbox)?.getAttribute('aria-selected')).toBe('true')
  })

  it('opens a request on click', async () => {
    const user = userEvent.setup()
    const router = renderAt('/inbox')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    const third = within(listbox).getAllByRole('option')[2]
    if (!third) throw new Error('Expected three rows')
    await user.click(third)
    expect(router.state.location.pathname).toBe(`/inbox/${third.id.replace('request-option-', '')}`)
  })
})

describe('RequestListbox key handling', () => {
  it('moves one row per key even when keys arrive before a re-render', async () => {
    renderAt('/inbox')
    const listbox = await screen.findByRole('listbox', { name: 'Inbox requests' })
    listbox.focus()
    // Two events in the same task: React has no chance to re-render between them.
    for (let i = 0; i < 2; i++) {
      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    }
    await waitFor(() => expect(activeOption(listbox)?.getAttribute('aria-posinset')).toBe('3'))
  })
})
