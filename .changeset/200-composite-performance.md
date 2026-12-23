---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster `Composite` items

[`Composite`](https://ariakit.com/reference/composite) items now do less work when they mount, when they unmount, and when the active item changes. In Chrome benchmarks, mounting 400 items takes 31% to 41% less script and rendering time, and the Interaction to Next Paint (INP) is 31% to 33% lower. The other times below are also script and rendering times, and each range covers two runs.

- **Mounting.** Items render one time less when they mount. Opening a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) with a search field takes 17% to 34% less time, and the INP of mounting 200 tabs with their panels is 13% to 21% lower.

- **Grids.** Items in a [`CompositeRow`](https://ariakit.com/reference/composite-row) also no longer render again to find their row. The INP of mounting a grid of 400 cells is 33% lower.

- **Keyboard navigation.** Moving to another item usually no longer runs code in every item. Moving across 400 items with the arrow keys takes 14% to 18% less time.

This applies to all components built on [`Composite`](https://ariakit.com/reference/composite): [`Combobox`](https://ariakit.com/reference/combobox), [`Menu`](https://ariakit.com/reference/menu), [`Menubar`](https://ariakit.com/reference/menubar), [`Radio`](https://ariakit.com/reference/radio), [`Select`](https://ariakit.com/reference/select), [`Tab`](https://ariakit.com/reference/tab), and [`Toolbar`](https://ariakit.com/reference/toolbar).
