---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster renders for `Button`, `Checkbox`, and other focusable components

Components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), [`Tab`](https://ariakit.com/reference/tab), and [`MenuItem`](https://ariakit.com/reference/menu-item), now do less work each time they render. The change is most noticeable on pages with many of these elements.

[`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), and [`Radio`](https://ariakit.com/reference/radio) also no longer render twice the first time that a click or a key press updates them.
