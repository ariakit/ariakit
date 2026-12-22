---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Focusable`](https://ariakit.com/reference/focusable) not updating the `tabindex` and `disabled` attributes when the `render` prop changes to an element with another tag, or when an element with a known tag, such as `render={<div />}`, mounts later. This also applies to components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`MenuItem`](https://ariakit.com/reference/menu-item) and [`ComboboxCancel`](https://ariakit.com/reference/combobox-cancel).
