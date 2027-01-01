---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with the [`portal`](https://ariakit.com/reference/combobox-popover#portal) or [`modal`](https://ariakit.com/reference/combobox-popover#modal) prop so that it has the `aria-multiselectable` attribute when it accepts multiple values, and so that its items get the right role when the popover role comes from the [`render`](https://ariakit.com/reference/combobox-popover#render) prop.
