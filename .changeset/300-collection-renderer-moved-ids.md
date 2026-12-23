---
"@ariakit/react-components": patch
---

Fixed `CollectionRenderer` without an `itemSize` overlapping items that change their size after other items are added, removed, or moved, when the items use their index as the `key` and combine the item `ref` with another ref. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
