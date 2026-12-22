---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Dialog`](https://ariakit.com/reference/dialog) that is open in HTML from the server moving focus to an [`autoFocus`](https://ariakit.com/reference/focusable#autofocus) element that is already in this HTML and hydrates later inside `Suspense`, and replacing the content with the fallback while its code loads. This also applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Popover`](https://ariakit.com/reference/popover).
