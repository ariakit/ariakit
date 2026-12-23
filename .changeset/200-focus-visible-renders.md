---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster keyboard navigation in lists

Moving focus with the keyboard no longer renders an item again only to update its `data-focus-visible` attribute. In our benchmarks, moving through 200 items with the arrow keys takes 26% less scripting time in a menu and 15% less in a combobox. This applies to all components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`CompositeItem`](https://ariakit.com/reference/composite-item), [`ComboboxItem`](https://ariakit.com/reference/combobox-item), and [`MenuItem`](https://ariakit.com/reference/menu-item).

The attribute is still set on the element. A component passed to the [`render`](https://ariakit.com/guide/composition) prop still receives it as a prop, and still renders again when it changes.
