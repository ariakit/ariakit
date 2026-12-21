---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Form`](https://ariakit.com/reference/form) not submitting on the first click on [`FormSubmit`](https://ariakit.com/reference/form-submit) when a [`FormError`](https://ariakit.com/reference/form-error) message that appeared or disappeared on blur moved the button away from the pointer. The message now updates when the mouse button is released.
