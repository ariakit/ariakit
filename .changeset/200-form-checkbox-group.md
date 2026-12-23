---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster groups of `FormCheckbox`

[`FormCheckbox`](https://ariakit.com/reference/form-checkbox) elements with the same [`name`](https://ariakit.com/reference/form-checkbox#name) share an array value. When one of them changes, the others no longer render again. In a group of 300 checkboxes, toggling 10 of them now takes 85% less scripting and rendering time, and the Interaction to Next Paint (INP) is 40% lower.

A checkbox now also keeps the other changes that the same event makes to the group. For example, a button that clicks several checkboxes in its event handler now adds all their values. Before, only the last one was added.
