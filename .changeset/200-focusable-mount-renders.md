---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fewer renders when focusable elements mount

[`Focusable`](https://ariakit.com/reference/focusable) and many components built on it, such as [`MenuItem`](https://ariakit.com/reference/menu-item) and [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor), no longer render a second time after they mount only to get the `tabindex` and `disabled` attributes for their element. This affects elements other than buttons and form controls. For example, showing all 243 options of a filtered [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) again takes 36% less scripting time in our benchmark.

The extra render remains in some cases, such as when a component in the [`render`](https://ariakit.com/guide/composition) prop chooses the element, and when the page hydrates HTML from the server.
