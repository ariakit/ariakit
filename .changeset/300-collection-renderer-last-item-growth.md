---
"@ariakit/react-components": patch
---

Fixed a horizontal `CollectionRenderer` without an `itemSize` updating again and again while its last item slowly gets wider. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`. Thanks to [@Pablo-aps](https://github.com/Pablo-aps).
