// An in-memory IndexedDB for Node, so the mock API's database works in tests.
import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'

if (typeof document !== 'undefined') {
  // Unmount rendered components after each DOM test. Testing Library only does
  // this on its own when Vitest globals are on, which this project leaves off.
  const { cleanup, configure } = await import('@testing-library/react')
  afterEach(cleanup)
  // findBy queries wait 1 second by default; a full parallel run of the
  // full-app tests can be slower than that on a busy machine.
  configure({ asyncUtilTimeout: 5000 })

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
