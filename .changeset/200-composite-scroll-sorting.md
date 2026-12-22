---
"@ariakit/components": patch
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster scrolling of `Composite` items

Scrolling the items of a [`Composite`](https://ariakit.com/reference/composite) no longer sorts them again. In a Chrome benchmark, scrolling a list of 400 items takes 40% less script time. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite) whose items can scroll: [`ComboboxList`](https://ariakit.com/reference/combobox-list), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), [`Menu`](https://ariakit.com/reference/menu), [`MenuList`](https://ariakit.com/reference/menu-list), [`Menubar`](https://ariakit.com/reference/menubar), [`RadioGroup`](https://ariakit.com/reference/radio-group), [`SelectList`](https://ariakit.com/reference/select-list), [`SelectPopover`](https://ariakit.com/reference/select-popover), [`TabList`](https://ariakit.com/reference/tab-list), and [`Toolbar`](https://ariakit.com/reference/toolbar).

The items are still sorted when they mount, unmount, or move in the page. When code outside of React moves an item out of the parent that the other items share, such as a drag and drop library, the new keyboard order is now available before the next paint, also when the item is out of view.

If an item, or the container that it renders into, is added to the page later, outside of the parent that the other items share, the keyboard order can be wrong until another item mounts or unmounts.
