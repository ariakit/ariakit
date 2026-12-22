---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Less work for closed and opening popups

Pages with many closed popups, such as a list where each row has its own [`Dialog`](https://ariakit.com/reference/dialog) or [`Popover`](https://ariakit.com/reference/popover), now mount faster. Opening a popup next to many elements, or a [`Dialog`](https://ariakit.com/reference/dialog) with a lot of content, is faster too.

- **Closed popups.** [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), [`Disclosure`](https://ariakit.com/reference/disclosure), and [`Dialog`](https://ariakit.com/reference/dialog) render fewer times when they mount while they are closed.

- **Opening next to many elements.** An open [`Dialog`](https://ariakit.com/reference/dialog) marks the elements around it with less work, so it opens faster in a container with many children, such as a long list.

- **Opening a dialog with a lot of content.** When a [`Dialog`](https://ariakit.com/reference/dialog) opens, the browser no longer updates the style of its whole content twice to set the `--dialog-viewport-height` CSS variable. A modal dialog that mounts when it opens, and doesn't know its disclosure element yet, also locks the page scroll once instead of twice.

The first two changes apply to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Menu`](https://ariakit.com/reference/menu) and [`Hovercard`](https://ariakit.com/reference/hovercard). The first one also applies to components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`TabPanel`](https://ariakit.com/reference/tab-panel).
