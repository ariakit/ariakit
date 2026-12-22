---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster `Composite` items

[`Composite`](https://ariakit.com/reference/composite) items now do less work when they mount, when they unmount, and when the active item changes. In a Chrome benchmark, mounting 400 items takes 30% less time on the main thread, and the Interaction to Next Paint (INP) is 29% lower. The other times below are also main-thread times.

- **Mounting.** Items render one time less when they mount. Opening a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) with a search field takes 27% less time, and mounting 200 tabs with their panels takes 14% less.

- **Grids.** Items in a [`CompositeRow`](https://ariakit.com/reference/composite-row) also no longer render again to find their row. Mounting a grid of 400 cells takes 37% less time, and its INP is 33% lower.

- **Keyboard navigation.** Moving to another item usually no longer runs code in every item. Moving across 400 items with the arrow keys takes 11% less time.

This applies to all components built on [`Composite`](https://ariakit.com/reference/composite): [`Combobox`](https://ariakit.com/reference/combobox), [`Menu`](https://ariakit.com/reference/menu), [`Menubar`](https://ariakit.com/reference/menubar), [`Radio`](https://ariakit.com/reference/radio), [`Select`](https://ariakit.com/reference/select), [`Tab`](https://ariakit.com/reference/tab), and [`Toolbar`](https://ariakit.com/reference/toolbar).
