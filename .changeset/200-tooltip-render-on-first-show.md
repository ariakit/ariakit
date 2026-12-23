---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

`Tooltip` renders its content the first time it shows

A [`Tooltip`](https://ariakit.com/reference/tooltip) no longer renders its content before it first shows. Until then, its text isn't in the page, its `ref` is `null`, and the effects of its content haven't run. Tests that look for the hidden text need to show the tooltip first.

If another element refers to the tooltip or to an element inside it, such as with `aria-describedby`, pass an `id` to [`Tooltip`](https://ariakit.com/reference/tooltip). It then renders its content from the start.
