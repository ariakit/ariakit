---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Improved the performance of [`ComboboxItem`](https://ariakit.com/reference/combobox-item) when a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with a nested [`ComboboxList`](https://ariakit.com/reference/combobox-list) opens. With React 19, opening a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) popup with [`unmountOnHide`](https://ariakit.com/reference/combobox-popover#unmountonhide), a search input, and 243 items now causes 20% fewer item renders.
