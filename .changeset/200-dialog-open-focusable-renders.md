---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Improved the performance of opening a [`Dialog`](https://ariakit.com/reference/dialog) with many focusable elements, which no longer renders all of them again after it opens. This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover). For example, opening a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with 243 options takes 13% to 17% less scripting time in our benchmark.
