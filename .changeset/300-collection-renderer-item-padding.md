---
"@ariakit/react-components": patch
---

Fixed `CollectionRenderer` without an `itemSize` overlapping items that change only their padding or border. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
