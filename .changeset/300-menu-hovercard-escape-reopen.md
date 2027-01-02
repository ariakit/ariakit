---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Menu`](https://ariakit.com/reference/menu) and [`Hovercard`](https://ariakit.com/reference/hovercard) closing again right after <kbd>Escape</kbd> when [`setOpen`](https://ariakit.com/reference/menu-provider#setopen) kept them open or the app opened them again. This also applies to [`Tooltip`](https://ariakit.com/reference/tooltip). Thanks to [@Pablo-aps](https://github.com/Pablo-aps).
