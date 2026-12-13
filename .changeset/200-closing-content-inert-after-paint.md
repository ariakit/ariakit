---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Less style work in the first frame of animated closes

A [`Dialog`](https://ariakit.com/reference/dialog) that animates out now becomes inert after the first frame of its close paints, not before it. In Chrome, making an element inert can update the style of every element in it, so the first frame of the close now updates the style of 81% fewer elements in the Settings with Section Navigation example of the Dialog recipe, and 67% fewer in the Current Section Popover example of the Table of Contents recipe. The total work stays the same.

Until that frame paints, the dialog still looks open. A key press, a pointer press, or a pointer that moves over the dialog makes it inert at once, so no input can move focus into it. A dialog without child elements, such as a tooltip with only text, is still inert at once. Tests that check right after a dialog closes whether it's inert or hidden from the accessibility tree may need to wait for the next frames.

This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog): [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).
