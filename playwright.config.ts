import { defineConfig, devices } from '@playwright/test'

const PORT = 4180
const isCI = Boolean(process.env.CI)

/**
 * End-to-end tests run against the production build, served by `vite preview`,
 * so they exercise what is deployed: the bundled app and the mock API in its
 * service worker. Each test gets a fresh browser context, so a fresh database.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // Each test's first load seeds 1,000 requests into IndexedDB and drafts
  // stream while it runs; more than two browsers at once starve each other.
  workers: 2,
  expect: { timeout: 10_000 },
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
})
