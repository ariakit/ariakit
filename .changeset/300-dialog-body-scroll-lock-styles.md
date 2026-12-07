---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Dialog`](https://ariakit.com/reference/dialog) removing inline styles that changed on the body element while the dialog was open when it releases the [`preventBodyScroll`](https://ariakit.com/reference/dialog#preventbodyscroll) lock. This also applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as modal [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu). Thanks to [@dan-b-hu](https://github.com/dan-b-hu) and [@narince](https://github.com/narince).
