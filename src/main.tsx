import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AppProviders } from './app/AppProviders'

/**
 * The mock API is on by default so the demo always works with no backend.
 * It is loaded as a separate chunk, so a build pointed at a real API
 * (VITE_USE_MOCK_API=false) never downloads it.
 */
async function startMockApiIfEnabled(): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK_API === 'false') return
  const { startMockApi } = await import('./mocks/browser')
  await startMockApi()
}

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found in index.html')
}

await startMockApiIfEnabled()

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
)
