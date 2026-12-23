---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster `Composite` items

[`Composite`](https://ariakit.com/reference/composite) items now do less work when they mount, when they unmount, when the active item changes, and when they scroll. In Chrome benchmarks that compare all the changes in this version with the previous one, mounting 400 items takes about 30% less script and rendering time, and mounting a grid of 400 cells takes about 40% less.

- **Mounting.** Items render one time less when they mount. Items in a [`CompositeRow`](https://ariakit.com/reference/composite-row) also no longer render again to find their row.

- **Keyboard navigation.** Moving to another item usually no longer runs code in every item. In the benchmarks, moving across 400 items with the arrow keys takes about a third less script and rendering time.

- **Scrolling.** Scrolling the items no longer sorts them again. In the benchmarks, scrolling a list of 400 items takes about 40% less script time.

The items are still sorted when they mount, unmount, or move in the page. When code outside of React moves an item out of the parent that the other items share, such as a drag and drop library, the new keyboard order is now available before the next paint, also when the item is out of view.

If an item, or the container that it renders into, is added to the page later, outside of the parent that the other items share, the keyboard order can be wrong until another item mounts or unmounts.

This applies to all components built on [`Composite`](https://ariakit.com/reference/composite): [`Combobox`](https://ariakit.com/reference/combobox), [`Menu`](https://ariakit.com/reference/menu), [`Menubar`](https://ariakit.com/reference/menubar), [`Radio`](https://ariakit.com/reference/radio), [`Select`](https://ariakit.com/reference/select), [`Tab`](https://ariakit.com/reference/tab), and [`Toolbar`](https://ariakit.com/reference/toolbar).
