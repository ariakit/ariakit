---
"@ariakit/react-components": patch
---

Documented how to avoid many updates in a horizontal `CollectionRenderer` with a `padding` or `paddingEnd` when its last item has no width of its own. Usually, the width `max-content` on this item is enough. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`. Thanks to [@Pablo-aps](https://github.com/Pablo-aps).
