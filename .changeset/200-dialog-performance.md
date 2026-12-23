---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Less work when `Dialog` mounts, opens, and closes

[`Dialog`](https://ariakit.com/reference/dialog) now renders fewer times when it mounts closed, and the browser does less style work before it shows that the dialog opens or closes. In Chrome benchmarks that compare all the changes in this version with the previous one, opening a modal dialog on a page with 3,000 cards has an Interaction to Next Paint (INP) that is about a third lower. For a settings dialog with a sidebar and a form, the INP of opening is about a quarter lower, and closing takes about half the rendering time.

- **Closed popups.** [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), [`Disclosure`](https://ariakit.com/reference/disclosure), and [`Dialog`](https://ariakit.com/reference/dialog) render fewer times when they mount while they are closed. This matters most on pages with many closed popups, such as a list where each row has its own [`Dialog`](https://ariakit.com/reference/dialog) or [`Popover`](https://ariakit.com/reference/popover). In the benchmarks, showing 100 rows with a closed dialog and a closed popover each takes about 12% less script time.

- **Opening a dialog with a lot of content.** When a [`Dialog`](https://ariakit.com/reference/dialog) opens, the browser no longer updates the style of its whole content twice to set the `--dialog-viewport-height` CSS variable. A modal dialog that mounts when it opens, and doesn't know its disclosure element yet, also locks the page scroll once instead of twice. In the benchmarks, opening the settings dialog takes more than a third less rendering time.

- **Opening on a page with a lot of content.** In Chrome, making an element inert can update the style of every element in it. A modal dialog with a backdrop now makes the page around it inert after the next paint, so the browser shows the dialog before it updates the style of the page. Until that paint, the dialog's backdrop keeps the pointer away from the page below it, and a key press makes the page inert at once, so it can't move focus to the page. A modal dialog without a backdrop, or one that opens while another modal dialog is open, makes the page inert at once, as before.

- **Closing.** A dialog that animates out becomes inert after the first frame of its close paints. In the benchmarks, that frame updates the style of almost 90% fewer elements in the settings dialog, and about 70% fewer in a popover with a table of contents. Until that frame paints, the dialog still looks open. A key press, or a pointer that moves over the dialog or presses it, makes it inert at once, so no input can move focus into it. A dialog without child elements, such as a tooltip with only text, is still inert at once.

The style work to make elements inert is the same in total. It only happens later.

Tests that check right after a dialog opens or closes whether the page or the dialog is inert or hidden from the accessibility tree may need to wait for the next frames.

This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog): [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover). The change for closed popups also applies to components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`TabPanel`](https://ariakit.com/reference/tab-panel).

The page becomes inert after the paint only with the [`modal`](https://ariakit.com/reference/dialog#modal) prop and a [`backdrop`](https://ariakit.com/reference/dialog#backdrop). A modal [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) renders no backdrop by default, so it needs the [`backdrop`](https://ariakit.com/reference/combobox-popover#backdrop) prop for this.
