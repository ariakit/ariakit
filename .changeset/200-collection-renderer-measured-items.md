---
"@ariakit/react-components": patch
---

Reduced the time that `CollectionRenderer` needs to measure items without an `itemSize`. In two runs of Chrome benchmarks with 10,000 items, scrolling takes 41% to 43% less script and rendering time, and resizing the items takes 44% to 47% less. This applies to all components built on `CollectionRenderer`, such as `ComboboxRenderer` and `SelectRenderer`.
