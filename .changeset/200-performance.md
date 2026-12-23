---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster components

This version makes many components faster. In our benchmarks, compared with the previous version:

- Showing 200 buttons with a closed [`Tooltip`](https://ariakit.com/reference/tooltip) each takes **80% less time**.
- Checking 10 of 300 [`FormCheckbox`](https://ariakit.com/reference/form-checkbox) elements in a group takes **85% less time**, and 10 of 100 [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) elements **75% less**.
- Typing in a [`Form`](https://ariakit.com/reference/form) with 200 required fields responds in **55% less time**.
- Opening a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) with a search field and 243 items takes **50% less time**.
- Opening a modal [`Dialog`](https://ariakit.com/reference/dialog) on a page with 3,000 cards responds in **35% less time**.
- Showing a table with 200 closed [`Popover`](https://ariakit.com/reference/popover) and 600 [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) elements responds in **25% less time**, and moving the pointer across it takes **55% less**.
- Showing 400 [`Composite`](https://ariakit.com/reference/composite) items, such as the items of a [`Menu`](https://ariakit.com/reference/menu) or a [`Toolbar`](https://ariakit.com/reference/toolbar), takes **30% less time**, and **40% less** in a grid.
- Moving through 400 [`Composite`](https://ariakit.com/reference/composite) items with the arrow keys takes **30% less time**.
- Scrolling a list with 400 [`Composite`](https://ariakit.com/reference/composite) items takes **40% less script time**.
