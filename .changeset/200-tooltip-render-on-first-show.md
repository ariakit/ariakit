---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

`Tooltip` renders its content the first time it shows

A closed [`Tooltip`](https://ariakit.com/reference/tooltip) no longer renders its content until the first time it shows. Most tooltips on a page never show, so a page with many of them now renders faster. In a Chrome benchmark that compares all the changes in this version with the previous one, showing a list with a tooltip for each of its 200 buttons has an Interaction to Next Paint (INP) that is more than 80% lower.

After that, the content stays in the page while the tooltip is closed, as before. The [`unmountOnHide`](https://ariakit.com/reference/tooltip#unmountonhide) prop still removes it each time the tooltip closes.

A tooltip still renders its content from the start if it has an `id`, because an element such as its anchor can refer to it with `aria-describedby` or `aria-labelledby`. The same applies to a tooltip with the [`alwaysVisible`](https://ariakit.com/reference/tooltip#alwaysvisible) prop, with `hidden` set to `false`, or with the deprecated `label` type.

Before any other tooltip shows for the first time:

- Its text isn't in the page, so tests that look for the hidden text need to show the tooltip first.
- Its `ref` and the `contentElement` state of its store are `null`.
- The components inside it aren't mounted, so their effects haven't run.

If an element refers to an element inside a tooltip, or to a tooltip by an ID that doesn't come from its `id` prop, such as one from the element in its `render` prop, pass an `id` to the [`Tooltip`](https://ariakit.com/reference/tooltip) component. Otherwise, the first element has no name or description from the tooltip until the tooltip shows for the first time.
