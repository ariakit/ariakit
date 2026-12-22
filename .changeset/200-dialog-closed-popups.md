---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Less work for closed and opening popups

Pages with many closed popups, such as a list where each row has its own [`Dialog`](https://ariakit.com/reference/dialog) or [`Popover`](https://ariakit.com/reference/popover), now mount faster. In a benchmark that shows 100 rows with a closed dialog and a closed popover each, the browser runs about 10 ms less script after the click that shows them. A [`Dialog`](https://ariakit.com/reference/dialog) with a lot of content opens faster too: a settings dialog responds 14% sooner, in 48 ms instead of 56 ms, with 35% less rendering work.

- **Closed popups.** [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), [`Disclosure`](https://ariakit.com/reference/disclosure), and [`Dialog`](https://ariakit.com/reference/dialog) render fewer times when they mount while they are closed.

- **Opening a dialog with a lot of content.** When a [`Dialog`](https://ariakit.com/reference/dialog) opens, the browser no longer updates the style of its whole content twice to set the `--dialog-viewport-height` CSS variable. A modal dialog that mounts when it opens, and doesn't know its disclosure element yet, also locks the page scroll once instead of twice.

Both changes apply to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Menu`](https://ariakit.com/reference/menu). The first one also applies to components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`TabPanel`](https://ariakit.com/reference/tab-panel).
