---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Improved the mount performance of [`Tab`](https://ariakit.com/reference/tab) and [`TabPanel`](https://ariakit.com/reference/tab-panel) without an explicit [`tabId`](https://ariakit.com/reference/tab-panel#tabid). With React 18 and later, pairing the panels with the tabs no longer renders all the tabs again.
