---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

`Dialog` makes elements inert after it paints

A modal [`Dialog`](https://ariakit.com/reference/dialog) with a backdrop now makes the page inert after the next paint, and a dialog that animates out becomes inert after the first frame of its exit animation. Tests that check right after a dialog opens or closes whether elements are inert or hidden from the accessibility tree, such as with a role query, may need to wait for the next frames.

This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu).
