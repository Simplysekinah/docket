/**
 * Starts the mock API in the browser: seeds IndexedDB on first visit, then
 * registers the service worker that answers /api calls.
 */
import { setupWorker } from 'msw/browser'
import { ensureSeeded } from './db'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)

export async function startMockApi(): Promise<void> {
  await ensureSeeded()
  await worker.start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    onUnhandledFrame: 'bypass',
    quiet: true,
  })
}
