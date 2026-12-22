---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

`Dialog` renders its backdrop when it first opens

A [`Dialog`](https://ariakit.com/reference/dialog) that stays in the DOM while it's closed no longer renders its [`backdrop`](https://ariakit.com/reference/dialog#backdrop) until it opens for the first time. After that, the backdrop stays in the DOM, hidden while the dialog is closed, as before. Pages with many closed modal dialogs now mount faster. In a benchmark that shows 100 rows with a closed dialog and a closed popover each, the browser does 21% less rendering and follow-up script work, about 10 ms of an interaction that takes about 280 ms. This doesn't count the script that runs during the click itself.

CSS transitions and animations of the backdrop work as before. Because the backdrop now mounts at the first open, a few things are different:

- A custom [`backdrop`](https://ariakit.com/reference/dialog#backdrop) component that animates with JavaScript when the dialog opens now mounts in the open state. To animate the first open too, set the values that it starts from, such as `initial={{ opacity: 0 }}` with Motion.

- A custom [`backdrop`](https://ariakit.com/reference/dialog#backdrop) component runs its mount effects at the first open.

- Code that looks for the backdrop element of a dialog that hasn't opened yet doesn't find it.

- The backdrop copies the `z-index` of the dialog when it mounts, so it now copies the value that the open dialog has.

A dialog that is visible while it's closed, such as with the [`alwaysVisible`](https://ariakit.com/reference/dialog#alwaysvisible) prop, still renders its backdrop right away.

This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog) when they render a backdrop, such as with the [`modal`](https://ariakit.com/reference/dialog#modal) or [`backdrop`](https://ariakit.com/reference/dialog#backdrop) prop: [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), which renders one only with the [`backdrop`](https://ariakit.com/reference/combobox-popover#backdrop) prop.
