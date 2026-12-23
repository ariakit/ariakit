---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fewer renders of focusable components

Components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), [`ComboboxItem`](https://ariakit.com/reference/combobox-item), and [`MenuItem`](https://ariakit.com/reference/menu-item), no longer render again in several cases where the result stays the same. In Chrome benchmarks with React 19 that compare all the changes in this version with the previous one, opening a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) with a search field and 243 items takes about half the script and rendering time. The faster [`Composite`](https://ariakit.com/reference/composite) items in this version are part of this gain.

- **When elements mount.** [`Focusable`](https://ariakit.com/reference/focusable) and many components built on it, such as [`MenuItem`](https://ariakit.com/reference/menu-item) and [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor), no longer render a second time after they mount only to get the `tabindex` and `disabled` attributes for their element. This affects elements other than buttons and form controls. In the benchmarks, showing all 243 items again after a search takes about a third less script time. The extra render remains in some cases, such as when a component in the [`render`](https://ariakit.com/guide/composition) prop chooses the element, and when the page hydrates HTML from the server.

- **When a popup opens.** A [`Dialog`](https://ariakit.com/reference/dialog) with many focusable elements no longer renders all of them again after it opens. This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover). With React 19, the [`ComboboxItem`](https://ariakit.com/reference/combobox-item) elements of a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with [`unmountOnHide`](https://ariakit.com/reference/combobox-popover#unmountonhide) and a nested [`ComboboxList`](https://ariakit.com/reference/combobox-list) also render one time less when it opens.

- **On the first click or key press.** [`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), and [`Radio`](https://ariakit.com/reference/radio) no longer render twice the first time that a click or a key press updates them. In the benchmarks, the first click that updates 300 checkboxes and 600 buttons takes about 45% less script time.

- **On each render.** Components built on [`Focusable`](https://ariakit.com/reference/focusable) also do less work each time they render. The change is most noticeable on pages with many of these elements.
