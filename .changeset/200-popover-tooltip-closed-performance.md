---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster pages with many closed popovers and tooltips

A page with many closed popovers and tooltips now takes less time to render and to respond to the pointer.

- **Moving the pointer.** [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor), [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor), and [`MenuButton`](https://ariakit.com/reference/menu-button) no longer add work each time the pointer leaves an element on the page.

- **Rendering.** A closed popover with an arrow no longer makes the browser update the style of the page when it renders. This applies to [`PopoverArrow`](https://ariakit.com/reference/popover-arrow), [`HovercardArrow`](https://ariakit.com/reference/hovercard-arrow), [`TooltipArrow`](https://ariakit.com/reference/tooltip-arrow), and [`MenuArrow`](https://ariakit.com/reference/menu-arrow).
