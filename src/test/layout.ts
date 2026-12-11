/**
 * jsdom has no layout: every element measures 0 x 0 and scrollTo does
 * nothing. Virtualised lists need a size to decide which rows to render, so
 * DOM tests that render one call this to give elements a fixed size and make
 * scrollTo move and fire a scroll event.
 */
export function stubLayout({ width = 360, height = 800 } = {}): () => void {
  const proto = HTMLElement.prototype
  const originalRect = proto.getBoundingClientRect.bind(proto)
  const originalScrollTo = Object.getOwnPropertyDescriptor(proto, 'scrollTo')

  proto.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height } as DOMRect
  }
  Object.defineProperty(proto, 'clientHeight', { configurable: true, get: () => height })
  proto.scrollTo = function scrollTo(this: HTMLElement, options?: ScrollToOptions | number) {
    const top = typeof options === 'number' ? options : (options?.top ?? 0)
    this.scrollTop = top
    this.dispatchEvent(new Event('scroll'))
  } as typeof proto.scrollTo

  return () => {
    proto.getBoundingClientRect = originalRect
    delete (proto as { clientHeight?: number }).clientHeight
    if (originalScrollTo) Object.defineProperty(proto, 'scrollTo', originalScrollTo)
    else delete (proto as { scrollTo?: unknown }).scrollTo
  }
}
