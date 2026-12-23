---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Popovers keep the anchor that you set

This update fixes several cases where a [`Popover`](https://ariakit.com/reference/popover) opened next to another element instead of the anchor that you set:

- **The element is already the anchor.** When [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) receives the element that is already the anchor, such as the current disclosure element or [`Combobox`](https://ariakit.com/reference/combobox) input, the popover now stays next to it until [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) receives `null`.

- **`PopoverProvider` with a store.** When [`PopoverProvider`](https://ariakit.com/reference/popover-provider) receives the [`store`](https://ariakit.com/reference/popover-provider#store) prop and [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) is passed as a `ref`, the popover now opens next to its anchor instead of its disclosure. This also applies to all components built on [`Popover`](https://ariakit.com/reference/popover), including [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover).

- **`ComboboxProvider` with a store.** When [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider) receives the [`store`](https://ariakit.com/reference/combobox-provider#store) prop, [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) now opens next to [`ComboboxAnchor`](https://ariakit.com/reference/combobox-anchor) instead of [`ComboboxSelect`](https://ariakit.com/reference/combobox-select).
