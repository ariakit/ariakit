---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Removed an extra render of every [`Tab`](https://ariakit.com/reference/tab) on mount when the [`TabPanel`](https://ariakit.com/reference/tab-panel) components have no explicit [`tabId`](https://ariakit.com/reference/tab-panel#tabid). This applies to React 18 and later.
