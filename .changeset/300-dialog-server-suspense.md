---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Dialog`](https://ariakit.com/reference/dialog) that is open in HTML from the server moving focus to an [`autoFocus`](https://ariakit.com/reference/focusable#autofocus) element that is already in this HTML and hydrates later inside `Suspense`, and replacing the content with the fallback while its code loads. This also applies to a [`Popover`](https://ariakit.com/reference/popover) or [`Menu`](https://ariakit.com/reference/menu) that is open through its [`PopoverProvider`](https://ariakit.com/reference/popover-provider) or [`MenuProvider`](https://ariakit.com/reference/menu-provider), and keeps the content of a [`Popover`](https://ariakit.com/reference/popover) or [`Menu`](https://ariakit.com/reference/menu) that is open through its [`open`](https://ariakit.com/reference/popover#open) prop or that opens before the code of its content loads.
