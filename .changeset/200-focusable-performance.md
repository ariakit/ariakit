---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster renders for `Button`, `Checkbox`, and other focusable components

[`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), and [`Radio`](https://ariakit.com/reference/radio) no longer render twice the first time that a click or a key press updates them. On a page with 300 checkboxes and 600 buttons, the first click that updates all of them takes 47% less scripting time in our benchmark.

Components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), [`Tab`](https://ariakit.com/reference/tab), and [`MenuItem`](https://ariakit.com/reference/menu-item), also do less work each time they render. The change is most noticeable on pages with many of these elements.
