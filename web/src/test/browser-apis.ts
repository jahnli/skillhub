// jsdom does not implement layout observation or the Font Loading API.
// Keep real shared components in DOM tests; layout is verified in Chromium.
if (typeof window !== 'undefined') {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
  if (!document.fonts) {
    const fonts = Object.assign(new EventTarget(), { ready: Promise.resolve() })
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
  }
}
