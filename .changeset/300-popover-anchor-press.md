---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Popover`](https://ariakit.com/reference/popover) moving or changing its width when a CSS `scale` makes its anchor smaller, such as a button that shrinks while it's pressed. To follow that scale, pass the [`getAnchorRect`](https://ariakit.com/reference/popover#getanchorrect) prop. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`Tooltip`](https://ariakit.com/reference/tooltip).
