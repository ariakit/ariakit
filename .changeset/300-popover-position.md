---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Correct popover positions in more cases

A [`Popover`](https://ariakit.com/reference/popover) no longer opens away from its anchor, or over it, in these cases:

- It has a [`PopoverArrow`](https://ariakit.com/reference/popover-arrow), a small anchor, and little space.
- The `html` element has a margin, such as for a site toolbar.
- An element around it has the `zoom` CSS property, in Chrome and Safari.
- It renders inside a web component that positions its content.
- It is [`fixed`](https://ariakit.com/reference/popover#fixed) inside an element with `content-visibility`, or with `filter` in recent Safari versions.

This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip).
