---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`DisclosureContent`](https://ariakit.com/reference/disclosure-content) staying on the page, invisible, for one more transition duration after its exit transitions ended when its CSS transitions `display` with `transition-behavior: allow-discrete`, as with the Tailwind `transition-discrete` utility. This applies to all components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover).
