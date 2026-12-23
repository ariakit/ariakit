---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Focusable`](https://ariakit.com/reference/focusable) keeping the `data-focus-visible` attribute when focus moves to a child element, and not getting it again on a key press after a click moves focus back. This also applies to all components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor).
