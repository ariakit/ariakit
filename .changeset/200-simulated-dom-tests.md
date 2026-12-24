---
"@ariakit/react-utils": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Component tests in jsdom and happy-dom

Components no longer have workarounds for test environments such as jsdom and happy-dom. Nothing changes for your users, but tests can fail. We recommend that you run component tests in a real browser with [Vitest Browser Mode](https://vitest.dev/guide/browser/).

If you can't move them yet:

- In jsdom, define `ResizeObserver` and `IntersectionObserver` in the test setup. In Jest 30, also define `PointerEvent` and `CSS.supports`.
- In Vitest with jsdom, also set `document.defaultView` to `jsdom.window`, and define the observers on it.

In every environment, a simulated hover must move the pointer, such as with a new `screenX` value. With Playwright, `userEvent` from `vitest/browser` does this.
