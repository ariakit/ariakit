---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Content is inert while it animates out

[`DisclosureContent`](https://ariakit.com/reference/disclosure-content) no longer takes clicks or focus while its CSS exit transition or animation runs. For example, a click on the page while the backdrop of a [`Dialog`](https://ariakit.com/reference/dialog) fades out now reaches the element below it.

This applies to all components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`TabPanel`](https://ariakit.com/reference/tab-panel), and to the backdrop of all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu).
