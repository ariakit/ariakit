---
"@ariakit/react-components": patch
---

Fixed the "Maximum update depth exceeded" error in components that call `useCollectionRenderer` or `useCompositeRenderer` without an `itemSize` and give the items an inline `ref` function.
