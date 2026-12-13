---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Content is inert while it animates out

[`DisclosureContent`](https://ariakit.com/reference/disclosure-content) is now inert while its CSS exit transition or animation runs, as [`Dialog`](https://ariakit.com/reference/dialog) already was. During that time, it doesn't take clicks or focus, and assistive technologies skip it.

This fixes a [`Dialog`](https://ariakit.com/reference/dialog) backdrop that took the clicks on the page until its CSS exit transition or animation ended. A click during that time now reaches the element under the backdrop. This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog) that render a backdrop: [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).

Other components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`TabPanel`](https://ariakit.com/reference/tab-panel), are inert while they animate out too.

In Firefox, a pointer that moves onto a [`MenuButton`](https://ariakit.com/reference/menu-button), [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor), or [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor) in a popup that animates out no longer opens its submenu, tooltip, or hovercard.
