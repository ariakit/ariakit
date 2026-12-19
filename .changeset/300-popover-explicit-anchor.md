---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) not keeping the [`Popover`](https://ariakit.com/reference/popover) next to the given element when that element was already the anchor, such as the current disclosure element or [`Combobox`](https://ariakit.com/reference/combobox) input. The popover now stays there until `setAnchorElement` receives `null`.
