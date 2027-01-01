---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Popover content that lines up with its anchor

The [`shift`](https://ariakit.com/reference/popover#shift) prop also accepts `"content"`. The popover then reaches past its anchor by its own padding and border, so its items line up with the button or the menu item that opens it. Ariakit reads the sizes from your styles, so you don't need a number that matches them, such as `-9`:

```tsx
<Menu shift="content" />
```

This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover). The new `--popover-anchor-border-width` CSS variable helps to calculate the width of such a popover.
