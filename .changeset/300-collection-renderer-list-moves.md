---
"@ariakit/react-components": patch
---

Fixed `CollectionRenderer` leaving items out when the list moves in its scroll element without a scroll or a resize, such as when the content above it collapses or when a right-to-left list gets wider. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
