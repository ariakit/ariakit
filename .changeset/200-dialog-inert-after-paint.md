---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster modal `Dialog` opening on large pages

Opening a modal [`Dialog`](https://ariakit.com/reference/dialog) on a page with 3,000 cards now has a 50% lower Interaction to Next Paint (INP) in Chrome. The dialog makes the page around it inert after the next paint, so the browser shows the dialog before it updates the style of the page. The total work stays the same. This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog) with the [`modal`](https://ariakit.com/reference/dialog#modal) prop: [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).

A key press or a pointer press before that paint makes the page inert at once, so the press can't move focus to the page or click it. When another modal dialog is already open, the new dialog makes the page inert at once, as before. Tests that check right after a modal dialog opens whether the page is inert or hidden from the accessibility tree may need to wait for the next frames.
