---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster modal `Dialog` opening on large pages

Opening a modal [`Dialog`](https://ariakit.com/reference/dialog) on a page with 3,000 cards now has a 50% lower Interaction to Next Paint (INP) in Chrome. The dialog makes the page around it inert after the next paint, so the browser shows the dialog before it updates the style of the page. The total work stays the same. This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog) with the [`modal`](https://ariakit.com/reference/dialog#modal) prop and a [`backdrop`](https://ariakit.com/reference/dialog#backdrop): [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), and [`SelectPopover`](https://ariakit.com/reference/select-popover). A modal [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) renders no backdrop by default, so it gets the faster opening only with the [`backdrop`](https://ariakit.com/reference/combobox-popover#backdrop) prop.

Until that paint, the dialog's backdrop keeps the pointer away from the page below it, and a key press makes the page inert at once, so it can't move focus to the page. A modal dialog without a backdrop, or one that opens while another modal dialog is open, makes the page inert at once, as before. Tests that check right after a modal dialog opens whether the page is inert or hidden from the accessibility tree may need to wait for the next frames.
