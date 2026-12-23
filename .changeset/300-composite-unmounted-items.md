---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed items staying in the store after they unmount when only some items of a [`Composite`](https://ariakit.com/reference/composite) receive the [`store`](https://ariakit.com/reference/composite-item#store) prop, which could make the arrow keys or [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) move to an item that is no longer on the page. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox) and [`Toolbar`](https://ariakit.com/reference/toolbar).
