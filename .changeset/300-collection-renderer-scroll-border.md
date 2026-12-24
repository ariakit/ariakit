---
"@ariakit/react-components": patch
---

Fixed `CollectionRenderer` with `overscan={0}` leaving out an item at the end of the view when its scroll element has a border. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
