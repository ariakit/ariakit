---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Less style work when `Dialog` opens and closes

[`Dialog`](https://ariakit.com/reference/dialog) now makes elements inert after the browser paints, not before. In Chrome, making an element inert can update the style of every element in it. So opening a modal dialog on a page with 3,000 cards now has a 50% lower Interaction to Next Paint (INP), and the first frame of an animated close updates the style of 81% fewer elements in a settings dialog with a sidebar and a form, and 67% fewer in a popover with a table of contents. The total work stays the same.

- **Opening.** A modal dialog with a backdrop makes the page around it inert after the next paint, so the browser shows the dialog before it updates the style of the page. Until that paint, the dialog's backdrop keeps the pointer away from the page below it, and a key press makes the page inert at once, so it can't move focus to the page. A modal dialog without a backdrop, or one that opens while another modal dialog is open, makes the page inert at once, as before.

- **Closing.** A dialog that animates out becomes inert after the first frame of its close paints. Until that frame paints, the dialog still looks open. A key press, or a pointer that moves over the dialog or presses it, makes it inert at once, so no input can move focus into it. A dialog without child elements, such as a tooltip with only text, is still inert at once.

Tests that check right after a dialog opens or closes whether the page or the dialog is inert or hidden from the accessibility tree may need to wait for the next frames.

This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog): [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover). The faster opening needs the [`modal`](https://ariakit.com/reference/dialog#modal) prop and a [`backdrop`](https://ariakit.com/reference/dialog#backdrop). A modal [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) renders no backdrop by default, so it gets the faster opening only with the [`backdrop`](https://ariakit.com/reference/combobox-popover#backdrop) prop.
