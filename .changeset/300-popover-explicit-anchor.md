---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Popovers keep the anchor that you set

A [`Popover`](https://ariakit.com/reference/popover) no longer opens next to another element instead of its anchor in these cases:

- [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) receives the element that is already the anchor, such as the [`Combobox`](https://ariakit.com/reference/combobox) input. The popover now keeps it until the function receives `null`.
- [`PopoverProvider`](https://ariakit.com/reference/popover-provider) receives the [`store`](https://ariakit.com/reference/popover-provider#store) prop, and [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) is passed as a `ref`.
- [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider) receives the [`store`](https://ariakit.com/reference/combobox-provider#store) prop, and you use [`ComboboxAnchor`](https://ariakit.com/reference/combobox-anchor) with [`ComboboxSelect`](https://ariakit.com/reference/combobox-select).

This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover).
