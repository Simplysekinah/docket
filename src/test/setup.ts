// An in-memory IndexedDB for Node, so the mock API's database works in tests.
import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'

if (typeof document !== 'undefined') {
  // Unmount rendered components after each DOM test. Testing Library only does
  // this on its own when Vitest globals are on, which this project leaves off.
  const { cleanup } = await import('@testing-library/react')
  afterEach(cleanup)

  // Browser APIs that jsdom lacks and Radix UI menus call.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView ??= function scrollIntoView() {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= function releasePointerCapture() {}
}
