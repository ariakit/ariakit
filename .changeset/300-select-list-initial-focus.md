---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`SelectPopover`](https://ariakit.com/reference/select-popover) on React 18 so that the [`SelectList`](https://ariakit.com/reference/select-list) inside it gets the focus when the popover mounts as it opens, such as with the [`unmountOnHide`](https://ariakit.com/reference/select-popover#unmountonhide) prop. Thanks to [@Prxithvi](https://github.com/Prxithvi).
