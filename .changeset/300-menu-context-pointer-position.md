---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed context menus without an arrow opening 4 pixels away from the pointer. They now move by 4 pixels, so the edge of the [`Menu`](https://ariakit.com/reference/menu) is exactly at the point from [`getAnchorRect`](https://ariakit.com/reference/menu#getanchorrect). This also applies to all components built on [`Popover`](https://ariakit.com/reference/popover) that open without an arrow next to a very small anchor, such as a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) at the text caret.
