---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Removed the `@floating-ui/dom` dependency from [`Popover`](https://ariakit.com/reference/popover) and all components built on it, which keep their props and CSS variables. If your code imports `@floating-ui/dom`, make sure that it's in your own dependencies.
