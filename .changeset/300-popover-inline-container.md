---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Popover`](https://ariakit.com/reference/popover) appearing a few pixels away from its anchor in Safari when it's inside inline text that contains its position, such as a `span` with `position: relative` or, for a [`fixed`](https://ariakit.com/reference/popover#fixed) popover, a CSS filter. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`Tooltip`](https://ariakit.com/reference/tooltip).
