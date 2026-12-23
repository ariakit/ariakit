---
"@ariakit/react-components": patch
---

Reduced the time that `CollectionRenderer` needs to measure items without an `itemSize`. In Chrome benchmarks with 10,000 items, scrolling takes 43% less script and rendering time, and resizing the items takes 44% less. This applies to all components built on `CollectionRenderer`, such as `ComboboxRenderer` and `SelectRenderer`.
