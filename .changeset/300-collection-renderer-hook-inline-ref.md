---
"@ariakit/react-components": patch
---

Fixed the "Maximum update depth exceeded" error in `CollectionRenderer`, and in components that call `useCollectionRenderer` or `useCompositeRenderer`, without an `itemSize` and with items that have an inline `ref` function. This applies to all components built on `CollectionRenderer`, such as `ComboboxRenderer` and `SelectRenderer`.
