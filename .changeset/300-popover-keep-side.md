---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Popover`](https://ariakit.com/reference/popover) to stay on the same side while it's open and fits there, and to get its full size again when its content grows, also the next time it opens. A popover that fills the available height now opens on the side with the most room. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).
