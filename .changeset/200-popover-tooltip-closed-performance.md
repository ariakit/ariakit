---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster popovers and tooltips

A page with many closed popovers and tooltips now takes less time to render and to respond to the pointer. In Chrome benchmarks that compare all the changes in this version with the previous one, showing a table of 200 rows, each with a closed popover and three tooltip anchors, has an Interaction to Next Paint (INP) that is about a quarter lower. Moving the pointer across its rows takes less than half the script and rendering time.

- **Moving the pointer.** [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor), [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor), and [`MenuButton`](https://ariakit.com/reference/menu-button) no longer add work each time the pointer leaves an element on the page.

- **Rendering.** A closed and hidden popover with an arrow no longer makes the browser update the style of the page when it renders. This applies to [`PopoverArrow`](https://ariakit.com/reference/popover-arrow), [`HovercardArrow`](https://ariakit.com/reference/hovercard-arrow), [`TooltipArrow`](https://ariakit.com/reference/tooltip-arrow), and [`MenuArrow`](https://ariakit.com/reference/menu-arrow).

- **Opening.** The browser usually updates the style of a popover's content one time less when the popover opens, which matters most for popovers with much content. This applies to [`Popover`](https://ariakit.com/reference/popover) and all components built on it, such as [`Menu`](https://ariakit.com/reference/menu) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).
