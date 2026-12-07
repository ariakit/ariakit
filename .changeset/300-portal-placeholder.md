---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover) briefly adding a hidden element to their parent element when they mount in a portal, which made the browser restyle the parent, such as when a dialog with [`unmountOnHide`](https://ariakit.com/reference/dialog#unmountonhide) opens from a [`DialogDisclosure`](https://ariakit.com/reference/dialog-disclosure). This applies to all components built on them, such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip), in React 18 and later, when they already know their disclosure or anchor element and it's in the page's document.
