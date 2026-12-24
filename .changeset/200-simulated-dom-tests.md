---
"@ariakit/react-utils": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Component tests in jsdom and happy-dom

Components no longer have workarounds for jsdom and happy-dom. Nothing changes for your users, but tests can fail. We recommend running component tests in a real browser with [Vitest Browser Mode](https://vitest.dev/guide/browser/).

If you can't move them yet:

- In jsdom, define `ResizeObserver`, `IntersectionObserver`, and `Element.prototype.scrollIntoView` in the test setup. Older versions, such as the one in Jest 30, also need `PointerEvent` and `CSS.supports`.
- In Vitest with jsdom, also set `document.defaultView` to `jsdom.window`, and define these APIs on it.

In every environment, a simulated hover must move the pointer, such as with a new `screenX` value. With Playwright, `userEvent` from `vitest/browser` does this.
