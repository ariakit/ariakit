---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster keyboard navigation in lists

Moving between items with the arrow keys now renders fewer components. In Chrome benchmarks that compare all the changes in this version with the previous one, moving through 200 items takes about a third less script time in a menu and about a quarter less in a combobox.

- **Focused items.** Moving focus with the keyboard no longer renders an item again only to update its `data-focus-visible` attribute. This applies to all components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`CompositeItem`](https://ariakit.com/reference/composite-item), [`ComboboxItem`](https://ariakit.com/reference/combobox-item), and [`MenuItem`](https://ariakit.com/reference/menu-item). The attribute is still set on the element. A component passed to the [`render`](https://ariakit.com/guide/composition) prop still receives it as a prop, and still renders again when it changes.

- **Lists in popups.** [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and other components that extend several stores render fewer components around their items.
