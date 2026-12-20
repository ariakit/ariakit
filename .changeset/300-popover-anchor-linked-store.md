---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Popover`](https://ariakit.com/reference/popover) opening next to its disclosure instead of its anchor when [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) is passed as a `ref` and [`PopoverProvider`](https://ariakit.com/reference/popover-provider) receives the [`store`](https://ariakit.com/reference/popover-provider#store) prop. This also applies to all components built on [`Popover`](https://ariakit.com/reference/popover), including [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover).
