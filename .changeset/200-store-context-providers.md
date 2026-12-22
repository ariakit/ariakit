---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Improved the performance of moving between items with the arrow keys in [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and other components that extend several stores, which now render about half as many components around their items. For example, moving across toolbar items that have a [`Tooltip`](https://ariakit.com/reference/tooltip) takes 16% less scripting time.
