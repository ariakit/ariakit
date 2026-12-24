---
"@ariakit/utils": patch
---

Removed the jsdom workarounds from `fireClickEvent`, `focusIntoView`, and `scrollIntoViewIfNeeded`, which now expect the APIs of a real browser. To test code that calls them, we recommend [Vitest Browser Mode](https://vitest.dev/guide/browser/).
