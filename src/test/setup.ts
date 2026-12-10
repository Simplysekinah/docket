// An in-memory IndexedDB for Node, so the mock API's database works in tests.
import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'

// Unmount rendered components after each DOM test. Testing Library only does
// this on its own when Vitest globals are on, which this project leaves off.
if (typeof document !== 'undefined') {
  const { cleanup } = await import('@testing-library/react')
  afterEach(cleanup)
}
