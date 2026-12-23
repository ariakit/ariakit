---
"@ariakit/react-components": patch
---

Faster `CollectionRenderer`

In our benchmarks, `CollectionRenderer` and the components built on it, such as `ComboboxRenderer`, are faster than in the previous version:

- Scrolling 200 nested renderers takes **50% less script time**.
- Scrolling a list of 10,000 items without an `itemSize` takes **35% less time**, and resizing its visible items **40% less**.

Updates that change every item of nested renderers can take 6% to 17% longer.

Items that read a value that React doesn't track, such as a ref or `store.getState()`, may not show its latest value anymore, and the `children` function can't call Hooks. Use a Hook, such as `useStoreState`, in a component that the function returns.
