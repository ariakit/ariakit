---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Popover`](https://ariakit.com/reference/popover) scrolling a virtualized list too early on open, and thus to the wrong position, when the [`updatePosition`](https://ariakit.com/reference/popover#updateposition) function finishes immediately. This also applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`SelectPopover`](https://ariakit.com/reference/select-popover) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).
