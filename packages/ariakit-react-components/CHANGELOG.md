# @ariakit/react-components

## 0.8.2

### `data-placement` attribute on popovers

[`Popover`](https://ariakit.com/reference/popover) and all components built on it, such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip), have a `data-placement` attribute with their current placement, such as `bottom-start`. It changes when the popover flips to another side, so you can style each side in CSS without reading the state:

```css
.popover[data-placement^="top"]:not([data-enter]) {
  translate: 0 8px;
}
```

If your popovers already have a `data-placement` attribute with another value, such as only the side, give it another name, because Ariakit now sets this one.

Thanks to [@DaniGuardiola](https://github.com/DaniGuardiola) and [@ciampo](https://github.com/ciampo) for proposing the feature, and [@benrodrs](https://github.com/benrodrs) for providing a workaround.

### Popover content that lines up with its anchor

The [`shift`](https://ariakit.com/reference/popover#shift) prop also accepts `"content"`. The popover then reaches past its anchor by its own padding and border, so its items line up with the button or the menu item that opens it. Ariakit reads the sizes from your styles, so you don't need a number that matches them, such as `-9`:

```tsx
<Menu shift="content" />
```

This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover). The new `--popover-anchor-border-width` CSS variable helps to calculate the width of such a popover.

### Other updates

- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect="always"`](https://ariakit.com/reference/combobox#autoselect) not activating the first item when it gets focus after the items are ready, such as in a [`Dialog`](https://ariakit.com/reference/dialog) that stays mounted while it's closed, or in any [`Dialog`](https://ariakit.com/reference/dialog) on React 18. Thanks to [@Aarpit688](https://github.com/Aarpit688).
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) sometimes moving focus between two Korean IME syllables, which could break the text that the user types. Thanks to [@flex-kwoncheol](https://github.com/flex-kwoncheol).
- Fixed [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with an input inside, such as the search field of a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select), briefly showing all items while it closes with an animation after the user selects a filtered item. The input value is now reset when the animation ends.
- Fixed [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with the [`portal`](https://ariakit.com/reference/combobox-popover#portal) or [`modal`](https://ariakit.com/reference/combobox-popover#modal) prop so that it has the `aria-multiselectable` attribute when it accepts multiple values, and so that its items get the right role when the popover role comes from the [`render`](https://ariakit.com/reference/combobox-popover#render) prop.
- Fixed the types of [`CheckboxProvider`](https://ariakit.com/reference/checkbox-provider), [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider), [`SelectProvider`](https://ariakit.com/reference/select-provider), and their store hooks rejecting a React state setter when the state is a union of literals, such as `useState<"grid" | "list">("grid")`. The callback parameter now has the same union type. If you compare it with another value, annotate the parameter, such as `(value: string) => …`.
- Fixed the [`setValues`](https://ariakit.com/reference/menu-provider#setvalues) type of [`MenuProvider`](https://ariakit.com/reference/menu-provider) and [`useMenuStore`](https://ariakit.com/reference/use-menu-store) rejecting a React state setter. Thanks to [@hdphuc201](https://github.com/hdphuc201).
- Fixed [`Popover`](https://ariakit.com/reference/popover) moving or changing its width when a CSS `scale` makes its anchor smaller, such as a button that shrinks while it's pressed. To follow that scale, pass the [`getAnchorRect`](https://ariakit.com/reference/popover#getanchorrect) prop. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`Tooltip`](https://ariakit.com/reference/tooltip).
- Fixed [`Popover`](https://ariakit.com/reference/popover) appearing a few pixels away from its anchor in Safari when it's inside inline text that contains its position, such as a `span` with `position: relative` or, for a [`fixed`](https://ariakit.com/reference/popover#fixed) popover, a CSS filter. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`Tooltip`](https://ariakit.com/reference/tooltip).
- Fixed [`Popover`](https://ariakit.com/reference/popover) to stay on the same side while it's open and fits there, and to get its full size again when its content grows, also the next time it opens. A popover that fills the available height now opens on the side with the most room. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).
- Fixed the [`setValue`](https://ariakit.com/reference/radio-provider#setvalue) type of [`RadioProvider`](https://ariakit.com/reference/radio-provider) and [`useRadioStore`](https://ariakit.com/reference/use-radio-store) rejecting a React state setter, such as the one from `useState("apple")`. The callback parameter now has the type of the value that you pass. If you compare it with another value, annotate the parameter, such as `(value: string) => …`.
- Fixed [`SelectPopover`](https://ariakit.com/reference/select-popover) on React 18 so that the [`SelectList`](https://ariakit.com/reference/select-list) inside it gets the focus when the popover mounts as it opens, such as with the [`unmountOnHide`](https://ariakit.com/reference/select-popover#unmountonhide) prop. Thanks to [@Prxithvi](https://github.com/Prxithvi).
- Updated dependencies: `@ariakit/utils@0.2.6`, `@ariakit/components@0.1.19`, `@ariakit/react-store@0.1.17`, `@ariakit/react-utils@0.2.12`, `@ariakit/store@0.1.15`

## 0.8.1

### Faster menus, tabs, and forms

The items of a [`Menu`](https://ariakit.com/reference/menu) or a [`Select`](https://ariakit.com/reference/select), and hidden [`TabPanel`](https://ariakit.com/reference/tab-panel) elements, usually no longer render again right after they mount, and typing in a form does less work. In our benchmarks:

- Opening a [`Menu`](https://ariakit.com/reference/menu) with 200 items takes **10% less time**.
- Showing 200 tabs with a [`TabPanel`](https://ariakit.com/reference/tab-panel) for each one takes **15% less time**.
- Typing in a [`Form`](https://ariakit.com/reference/form) with 200 required fields takes **15% less time**.

### Component tests in jsdom and happy-dom

Components no longer have workarounds for jsdom and happy-dom. Nothing changes for your users, but tests can fail. We recommend running component tests in a real browser with [Vitest Browser Mode](https://vitest.dev/guide/browser/).

If you can't move them yet:

- In jsdom, define `ResizeObserver`, `IntersectionObserver`, and `Element.prototype.scrollIntoView` in the test setup. Older versions, such as the one in Jest 30, also need `PointerEvent` and `CSS.supports`.
- In Vitest with jsdom, also set `document.defaultView` to `jsdom.window`, and define these APIs on it.

In every environment, a simulated hover must move the pointer, such as with a new `screenX` value. With Playwright, `userEvent` from `vitest/browser` does this.

### Correct popover positions in more cases

A [`Popover`](https://ariakit.com/reference/popover) no longer opens away from its anchor, or over it, in these cases:

- It has a [`PopoverArrow`](https://ariakit.com/reference/popover-arrow), a small anchor, and little space.
- The `html` element has a margin, such as for a site toolbar.
- An element around it has the `zoom` CSS property, in Chrome and Safari.
- It renders inside a web component that positions its content.
- It is [`fixed`](https://ariakit.com/reference/popover#fixed) inside an element with `content-visibility`, or with `filter` in recent Safari versions.

This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip).

### Other updates

- Removed the `@floating-ui/dom` dependency from [`Popover`](https://ariakit.com/reference/popover) and all components built on it, which keep their props and CSS variables. If your code imports `@floating-ui/dom`, make sure that it's in your own dependencies.
- Added a private hook that Ariakit components use to read the state of one item of a list, and to only check it again when that item changes.
- Fixed `CollectionRenderer` leaving items out when the list moves in its scroll element without a scroll or a resize, such as when the content above it collapses or when a right-to-left list gets wider. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
- Documented how to avoid many updates in a horizontal `CollectionRenderer` with a `padding` or `paddingEnd` when its last item has no width of its own. Usually, the width `max-content` on this item is enough. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`. Thanks to [@Pablo-aps](https://github.com/Pablo-aps).
- Fixed `CollectionRenderer` with `overscan={0}` leaving out an item at the end of the view when its scroll element has a border. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with inline autocompletion keeping the previous text when the [`value`](https://ariakit.com/reference/combobox-item#value) of the active [`ComboboxItem`](https://ariakit.com/reference/combobox-item) changes.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) sometimes moving back to the first item, or losing the active item, when the items change during the first arrow key press after typing. Thanks to [@aaqilmohamedkt](https://github.com/aaqilmohamedkt).
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with inline autocompletion completing a value that was just deselected when the app then changes the other selected values.
- Fixed [`Composite`](https://ariakit.com/reference/composite) with [`virtualFocus`](https://ariakit.com/reference/composite-provider#virtualfocus) sending a second `focus` event to the active item on the first key press after a click. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox).
- Fixed [`Composite`](https://ariakit.com/reference/composite) losing the active item when the `id` of that item changes. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox), [`Menu`](https://ariakit.com/reference/menu), and [`Toolbar`](https://ariakit.com/reference/toolbar). Thanks to [@mayank99](https://github.com/mayank99) and [@Pablo-aps](https://github.com/Pablo-aps).
- Fixed items staying in the tab order when they hydrate after their container, such as inside a `Suspense` boundary. In a list with virtual focus, this could keep <kbd>Tab</kbd> from leaving the list. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Select`](https://ariakit.com/reference/select), [`Tab`](https://ariakit.com/reference/tab), and [`Toolbar`](https://ariakit.com/reference/toolbar).
- Fixed [`MenuButton`](https://ariakit.com/reference/menu-button) opening the menu without moving the focus into it when keys are pressed before React 18 hydrates the page. Thanks to [@Pablo-aps](https://github.com/Pablo-aps).
- Fixed the missing or incorrect `role` of [`SelectItem`](https://ariakit.com/reference/select-item) and [`SelectRow`](https://ariakit.com/reference/select-row) elements in the HTML from the server.
- Updated dependencies: `@ariakit/react-store@0.1.16`, `@ariakit/react-utils@0.2.11`, `@ariakit/store@0.1.14`, `@ariakit/utils@0.2.5`, `@ariakit/components@0.1.18`

## 0.8.0

### Removed `dialog/utils/orchestrate` and `dialog/utils/supports-inert`

**BREAKING** if you import from `@ariakit/react-components/dialog/utils/orchestrate` or `@ariakit/react-components/dialog/utils/supports-inert`.

These helpers moved to `@ariakit/utils`.

Before:

```ts
import { setProperty } from "@ariakit/react-components/dialog/utils/orchestrate";
import { supportsInert } from "@ariakit/react-components/dialog/utils/supports-inert";
```

After:

```ts
import { setProperty, supportsInert } from "@ariakit/utils";
```

### Faster `CollectionRenderer`

In our benchmarks, `CollectionRenderer` and the components built on it, such as `ComboboxRenderer`, are faster than in the previous version:

- Scrolling 200 nested renderers takes **50% less script time**.
- Scrolling a list of 10,000 items without an `itemSize` takes **35% less time**, and resizing its visible items **40% less**.

Updates that change every item of nested renderers can take 6% to 17% longer.

Items that read a value that React doesn't track, such as a ref or `store.getState()`, may not show its latest value anymore, and the `children` function can't call Hooks. Use a Hook, such as `useStoreState`, in a component that the function returns.

### `Dialog` makes elements inert after it paints

A modal [`Dialog`](https://ariakit.com/reference/dialog) with a backdrop now makes the page inert after the next paint, and a dialog that animates out becomes inert after the first frame of its exit animation. Tests that check right after a dialog opens or closes whether elements are inert or hidden from the accessibility tree, such as with a role query, may need to wait for the next frames.

This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu).

### Faster components

This version makes many components faster. In our benchmarks, compared with the previous version:

- Showing 200 buttons with a closed [`Tooltip`](https://ariakit.com/reference/tooltip) each takes **80% less time**.
- Checking 10 of 300 [`FormCheckbox`](https://ariakit.com/reference/form-checkbox) elements in a group takes **85% less time**, and 10 of 100 [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) elements **75% less**.
- Typing in a [`Form`](https://ariakit.com/reference/form) with 200 required fields responds in **55% less time**.
- Opening a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) with a search field and 243 items takes **50% less time**.
- Opening a modal [`Dialog`](https://ariakit.com/reference/dialog) on a page with 3,000 cards responds in **35% less time**.
- Showing a table with 200 closed [`Popover`](https://ariakit.com/reference/popover) and 600 [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) elements responds in **25% less time**, and moving the pointer across it takes **55% less**.
- Showing 400 [`Composite`](https://ariakit.com/reference/composite) items, such as the items of a [`Menu`](https://ariakit.com/reference/menu) or a [`Toolbar`](https://ariakit.com/reference/toolbar), takes **30% less time**, and **40% less** in a grid.
- Moving through 400 [`Composite`](https://ariakit.com/reference/composite) items with the arrow keys takes **30% less time**.
- Scrolling a list with 400 [`Composite`](https://ariakit.com/reference/composite) items takes **40% less script time**.

### `Tooltip` renders its content the first time it shows

A [`Tooltip`](https://ariakit.com/reference/tooltip) no longer renders its content before it first shows. Until then, its text isn't in the page, its `ref` is `null`, and the effects of its content haven't run. Tests that look for the hidden text need to show the tooltip first.

If another element refers to the tooltip or to an element inside it, such as with `aria-describedby`, pass an `id` to [`Tooltip`](https://ariakit.com/reference/tooltip). It then renders its content from the start.

### Checkbox groups use the current values

A [`FormCheckbox`](https://ariakit.com/reference/form-checkbox) or [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) in a group now keeps the other changes that the same event makes to the group, such as when a button clicks several checkboxes.

A [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) is now unchecked when the menu [`values`](https://ariakit.com/reference/menu-provider#values) don't include its name. If you control them, include each name in the object that [`setValues`](https://ariakit.com/reference/menu-provider#setvalues) saves, or control the item with [`checked`](https://ariakit.com/reference/menu-item-checkbox#checked).

### Content is inert while it animates out

[`DisclosureContent`](https://ariakit.com/reference/disclosure-content) no longer takes clicks or focus while its CSS exit transition or animation runs. For example, a click on the page while the backdrop of a [`Dialog`](https://ariakit.com/reference/dialog) fades out now reaches the element below it.

This applies to all components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`TabPanel`](https://ariakit.com/reference/tab-panel), and to the backdrop of all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu).

### Popovers keep the anchor that you set

A [`Popover`](https://ariakit.com/reference/popover) no longer opens next to another element instead of its anchor in these cases:

- [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) receives the element that is already the anchor, such as the [`Combobox`](https://ariakit.com/reference/combobox) input. The popover now keeps it until the function receives `null`.
- [`PopoverProvider`](https://ariakit.com/reference/popover-provider) receives the [`store`](https://ariakit.com/reference/popover-provider#store) prop, and [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) is passed as a `ref`.
- [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider) receives the [`store`](https://ariakit.com/reference/combobox-provider#store) prop, and you use [`ComboboxAnchor`](https://ariakit.com/reference/combobox-anchor) with [`ComboboxSelect`](https://ariakit.com/reference/combobox-select).

This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### Other updates

- Changed `useFocusable`, `useCommand`, `useButton`, and other hooks built on them to return `data-focus-visible` only when the `render` prop has a component or a function. The attribute is still set on the element.
- Fixed the "Maximum update depth exceeded" error in `CollectionRenderer`, and in components that call `useCollectionRenderer` or `useCompositeRenderer`, without an `itemSize` and with items that have an inline `ref` function. This applies to all components built on `CollectionRenderer`, such as `ComboboxRenderer` and `SelectRenderer`.
- Fixed `CollectionRenderer` without an `itemSize` overlapping items that change only their padding or border. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
- Fixed a horizontal `CollectionRenderer` without an `itemSize` updating again and again while its last item slowly gets wider. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`. Thanks to [@Pablo-aps](https://github.com/Pablo-aps).
- Fixed `CollectionRenderer` without an `itemSize` overlapping items that change their size after other items are added, removed, or moved, when the items use their index as the `key` and combine the item `ref` with another ref. This applies to all components built on `CollectionRenderer`, such as `CompositeRenderer` and `ComboboxRenderer`.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) moving its list back to the top when more items load after the user scrolls the list just as it opens.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) committing IME composition text early, such as typing `사과` with a Korean IME and getting `ㅅ사과`, when an item becomes active during the composition, such as through [`setActiveId`](https://ariakit.com/reference/use-combobox-store#setactiveid), including after the user moved to an item with the arrow keys. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite) with [`virtualFocus`](https://ariakit.com/reference/composite-provider#virtualfocus). Thanks to [@flex-doeun](https://github.com/flex-doeun) and [@hunkyukang](https://github.com/hunkyukang).
- Fixed items staying in the store after they unmount when only some items of a [`Composite`](https://ariakit.com/reference/composite) receive the [`store`](https://ariakit.com/reference/composite-item#store) prop, which could make the arrow keys or [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) move to an item that is no longer on the page. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox) and [`Toolbar`](https://ariakit.com/reference/toolbar).
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) removing inline styles that changed on the body element while the dialog was open when it releases the [`preventBodyScroll`](https://ariakit.com/reference/dialog#preventbodyscroll) lock. This also applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as modal [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu). Thanks to [@dan-b-hu](https://github.com/dan-b-hu) and [@narince](https://github.com/narince).
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) that is open in HTML from the server moving focus to an [`autoFocus`](https://ariakit.com/reference/focusable#autofocus) element that is already in this HTML and hydrates later inside `Suspense`, and replacing the content with the fallback while its code loads. This also applies to a [`Popover`](https://ariakit.com/reference/popover) or [`Menu`](https://ariakit.com/reference/menu) that is open through its [`PopoverProvider`](https://ariakit.com/reference/popover-provider) or [`MenuProvider`](https://ariakit.com/reference/menu-provider), and keeps the content of a [`Popover`](https://ariakit.com/reference/popover) or [`Menu`](https://ariakit.com/reference/menu) that is open through its [`open`](https://ariakit.com/reference/popover#open) prop or that opens before the code of its content loads.
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) not updating the `tabindex` and `disabled` attributes when the `render` prop changes to an element with another tag, or when an element with a known tag, such as `render={<div />}`, mounts later. This also applies to components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`MenuItem`](https://ariakit.com/reference/menu-item) and [`ComboboxCancel`](https://ariakit.com/reference/combobox-cancel).
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) keeping the `data-focus-visible` attribute when focus moves to a child element, and not getting it again on a key press after a click moves focus back. This also applies to all components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor).
- Fixed [`Form`](https://ariakit.com/reference/form) not focusing the first invalid field in the document after a failed submission when the form store included a field that wasn't mounted.
- Fixed [`Form`](https://ariakit.com/reference/form) submitting a rejected value when another validation starts before [`submit`](https://ariakit.com/reference/use-form-store#submit) reads the errors.
- Fixed [`removeValue`](https://ariakit.com/reference/use-form-store#removevalue) adding a `null` item when the index is outside the array. Thanks to [@khawajaacode](https://github.com/khawajaacode).
- Fixed [`Form`](https://ariakit.com/reference/form) moving focus to an invalid field long after a submission failed with no invalid field, such as when a server error was set and another field mounted later.
- Fixed [`DisclosureContent`](https://ariakit.com/reference/disclosure-content) staying on the page, invisible, for one more transition duration after its exit transitions ended when its CSS transitions `display` with `transition-behavior: allow-discrete`, as with the Tailwind `transition-discrete` utility. This applies to all components built on [`DisclosureContent`](https://ariakit.com/reference/disclosure-content), such as [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover).
- Fixed [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor) in Chrome showing its hovercard again after a click with [`hideOnClick`](https://ariakit.com/reference/hovercard-anchor#hideonclick), or after Escape, when the mouse moved from a `::before` pseudo-element of the anchor, such as a larger hit area, into the anchor. This also applies to [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor).
- Fixed [`Menu`](https://ariakit.com/reference/menu) losing its accessible name, or taking the name of another element, when its [`MenuButton`](https://ariakit.com/reference/menu-button) gets another `id`. This also applies to [`MenuList`](https://ariakit.com/reference/menu-list).
- Fixed context menus without an arrow opening 4 pixels away from the pointer. They now move by 4 pixels, so the edge of the [`Menu`](https://ariakit.com/reference/menu) is exactly at the point from [`getAnchorRect`](https://ariakit.com/reference/menu#getanchorrect). This also applies to all components built on [`Popover`](https://ariakit.com/reference/popover) that open without an arrow next to a very small anchor, such as a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) at the text caret.
- Fixed [`MenuItemRadio`](https://ariakit.com/reference/menu-item-radio) showing the wrong checked item when its [`onChange`](https://ariakit.com/reference/menu-item-radio#onchange) prop renders with `flushSync`.
- Fixed [`MenuItem`](https://ariakit.com/reference/menu-item) getting the role for the previous `role` of its [`Menu`](https://ariakit.com/reference/menu) when both render at the same time. This also applies to [`ComboboxItem`](https://ariakit.com/reference/combobox-item) in a custom content element.
- Fixed [`Popover`](https://ariakit.com/reference/popover) scrolling a virtualized list too early on open, and thus to the wrong position, when the [`updatePosition`](https://ariakit.com/reference/popover#updateposition) function finishes immediately. This also applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`SelectPopover`](https://ariakit.com/reference/select-popover) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover) briefly adding a hidden element to their parent element when they mount in a portal, which made the browser restyle the parent, such as when a dialog with [`unmountOnHide`](https://ariakit.com/reference/dialog#unmountonhide) opens from a [`DialogDisclosure`](https://ariakit.com/reference/dialog-disclosure). This applies to all components built on them, such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip), in React 18 and later, when they already know their disclosure or anchor element and it's in the page's document.
- Fixed <kbd>Tab</kbd> stopping at each radio button of a group without a checked radio in Chrome with React 19. This affected [`FormRadio`](https://ariakit.com/reference/form-radio), and [`Radio`](https://ariakit.com/reference/radio) without a [`RadioProvider`](https://ariakit.com/reference/radio-provider).
- Fixed [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) and [`Select`](https://ariakit.com/reference/select) submitting a different value than the one they show after their form resets, such as after a React 19 form action.
- Fixed `TagInput` grouping edits from separate fields together or splitting a typing group after a paste that added no tags. Undo now restores the text when a tag and its delimiter arrive in one input event.
- Updated dependencies: `@ariakit/react-utils@0.2.10`, `@ariakit/components@0.1.17`, `@ariakit/store@0.1.13`, `@ariakit/utils@0.2.4`, `@ariakit/react-store@0.1.15`

## 0.7.3

### `hideOnClick` prop on hovercard and tooltip anchors

The new [`hideOnClick`](https://ariakit.com/reference/hovercard-anchor#hideonclick) prop on [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor) and [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) hides the popup when people click the anchor. It's useful for a link whose page loads next, such as a link in a sidebar. The prop defaults to `false`, and it also accepts a callback that receives the click event:

```tsx
<HovercardAnchor hideOnClick href="/components/button">
  Button
</HovercardAnchor>
```

The popup stays open when the click event is prevented, or when a modifier key opens the link in a new tab or downloads it.

When a popup closes while the mouse rests on its anchor, such as after a click with [`hideOnClick`](https://ariakit.com/reference/hovercard-anchor#hideonclick) or after <kbd>Escape</kbd>, moving the mouse on the anchor doesn't show the popup again until the mouse leaves the anchor. The same applies after focus leaves the anchor while the mouse rests on it. [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) already did this, and [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor) now does too.

[`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) also shows its tooltip on a mouse move that has no mouse enter before it, such as on a page that hydrates under a resting mouse, as [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor) already did.

### `hideWhenAnchorHidden` prop on popovers

The new [`hideWhenAnchorHidden`](https://ariakit.com/reference/popover#hidewhenanchorhidden) prop closes a popover when its anchor goes from visible to fully hidden by the scroll containers and other elements that clip it, on either axis. For example, a [`Tooltip`](https://ariakit.com/reference/tooltip) now closes when its [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) scrolls out of a scrollable panel, instead of following the anchor outside the panel.

A partly visible anchor keeps the popover open, and so does a page scroll that moves the anchor out of the browser window. The popover also stays open while focus is inside it, including in a popup nested in it.

The prop defaults to `true` on [`Hovercard`](https://ariakit.com/reference/hovercard) and [`Tooltip`](https://ariakit.com/reference/tooltip). It defaults to `false` on [`Popover`](https://ariakit.com/reference/popover) and the other components built on it, such as [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).

```tsx
<Tooltip hideWhenAnchorHidden={false}>Add to bookmarks</Tooltip>
<Popover hideWhenAnchorHidden>Filter options</Popover>
```

Thanks to [@ItaiYosephi](https://github.com/ItaiYosephi) for reporting the issue, [@vivshaw](https://github.com/vivshaw) for providing a reproduction and suggesting a configurable behavior, and [@gonzoblasco](https://github.com/gonzoblasco) for proposing a scroll listener approach.

### `hoverOnScroll` prop on hovercard and tooltip anchors

The new [`hoverOnScroll`](https://ariakit.com/reference/hovercard-anchor#hoveronscroll) prop on [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor) and [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) lets a scroll under a resting mouse pointer count as hover. It's useful for a list of links that people scroll with the mouse wheel, such as a sidebar.

When a scroll moves the anchor under the pointer, the popup shows after the show timeout. If the popup is already open for another anchor of the same store, it moves to this anchor at once. When a scroll leaves neither the current anchor nor the popup under the pointer, the popup hides after the hide timeout.

Only a mouse pointer counts, after it moves and until the next press or key press. Modifier keys such as <kbd>Shift</kbd> don't end it, so a sideways scroll with <kbd>Shift</kbd> and the mouse wheel still counts. The prop also accepts a callback that receives the scroll event:

```tsx
<HovercardAnchor hoverOnScroll href="/components/button">
  Button
</HovercardAnchor>
<TooltipAnchor hoverOnScroll={(event) => event.target === sidebar}>
  Settings
</TooltipAnchor>
```

Thanks to [@ItaiYosephi](https://github.com/ItaiYosephi) for reporting the issue, [@vivshaw](https://github.com/vivshaw) for suggesting a configurable behavior, and [@gonzoblasco](https://github.com/gonzoblasco) for proposing a scroll listener approach.

### `Hovercard` staying open while in use

[`Hovercard`](https://ariakit.com/reference/hovercard) no longer hides in these cases:

- **Mouse in a frame.** The mouse moves inside a same-origin `iframe` in the hovercard.
- **Focus in a frame.** The mouse leaves the hovercard while focus is inside a same-origin `iframe` in it.
- **Press on the hovercard.** A press that started on the hovercard lasts, such as a drag on a resize grip inside it that goes past its edge.
- **Focus in a shadow root.** The mouse leaves a hovercard that renders in a shadow root while focus is inside it or inside a nested hovercard.
- **Focus during a pending hide.** Focus moves into the hovercard or a nested hovercard after the mouse leaves and before the hide timeout ends, such as with <kbd>Tab</kbd> from the focused anchor.

These fixes apply to all components built on [`Hovercard`](https://ariakit.com/reference/hovercard), such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip).

Thanks to [@krishbuilds01](https://github.com/krishbuilds01) for proposing a fix and a reproduction for focus inside a shadow root, and [@shubham-bodiwal](https://github.com/shubham-bodiwal) for proposing a fix and a reproduction for focus during a pending hide.

### Other updates

- Fixed [`Hovercard`](https://ariakit.com/reference/hovercard) staying open when the mouse stops on its way to it, and another hovercard anchor under the stopped mouse not showing its hovercard. This applies to all components built on [`Hovercard`](https://ariakit.com/reference/hovercard), such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip).

## 0.7.2

### Default `arrowPadding` based on the corner radius

When the [`arrowPadding`](https://ariakit.com/reference/popover#arrowpadding) prop isn't set, a [`PopoverArrow`](https://ariakit.com/reference/popover-arrow) now stays clear of the rounded corners on the side of the popover where it renders. Near the side of the viewport, the arrow of a rounded or pill-shaped popover no longer slides under the curve. In exchange, it may point a little farther from the anchor center than before.

The default padding follows the corner radius every time the popover position updates, and it's never less than 4 pixels, the previous default. With a `*-start` or `*-end` placement and a small anchor, such as an icon button, the popover may move farther past the edge of the anchor than before, so the arrow can keep pointing at the anchor.

```tsx
<Tooltip style={{ borderRadius: 9999 }}>
  <TooltipArrow />
  Add to favorites
</Tooltip>
```

An explicit [`arrowPadding`](https://ariakit.com/reference/popover#arrowpadding) value still takes precedence. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), including [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).

### New `RadioGroupLabel` component

The new [`RadioGroupLabel`](https://ariakit.com/reference/radio-group-label) component labels a [`RadioGroup`](https://ariakit.com/reference/radio-group). Render it inside the group, and the group gets an `aria-labelledby` attribute that points to the label.

```tsx
<RadioProvider>
  <RadioGroup>
    <RadioGroupLabel>Favorite fruit</RadioGroupLabel>
    <Radio value="apple" />
    <Radio value="orange" />
  </RadioGroup>
</RadioProvider>
```

The group gets the label id after hydration, so server-rendered HTML doesn't name the group. An `aria-label` prop on the [`RadioGroup`](https://ariakit.com/reference/radio-group) still takes precedence over the label.

### `data-instant` attribute on tooltips

The [`Tooltip`](https://ariakit.com/reference/tooltip) component now renders the [`data-instant`](https://ariakit.com/guide/styling#data-instant) attribute while it shows at once because of the [`skipTimeout`](https://ariakit.com/reference/use-tooltip-store#skiptimeout) window, and while it hides because another tooltip replaces it. A tooltip that shows after the normal delay doesn't have this attribute. This works across tooltips with separate stores.

Use it to skip the exit transition of the replaced tooltip, so the contents of the two tooltips don't overlap:

```css
.tooltip[data-instant]:not([data-open]) {
  transition: none;
}
```

### Form pending states with overlapping callbacks

The `validating` and `submitting` states of [`useFormStore`](https://ariakit.com/reference/use-form-store) now stay `true` until every overlapping validation or submission finishes. Before, the first one to finish set the state to `false`. For example, a blur autosave that runs after a manual submission no longer enables [`FormSubmit`](https://ariakit.com/reference/form-submit) and [`FormReset`](https://ariakit.com/reference/form-reset) while the autosave is still pending.

Callbacks passed to [`useFormValidate`](https://ariakit.com/reference/use-form-validate) and [`useFormSubmit`](https://ariakit.com/reference/use-form-submit) must settle. If a debounced callback cancels a previous call, resolve the previous promise instead of leaving it pending. Otherwise, the form stays in a pending state.

### Other updates

- Fixed arrow keys moving focus out of a text field rendered as [`CompositeItem`](https://ariakit.com/reference/composite-item) before the caret reached the start or end of the text when a two-dimensional composite sets [`orientation`](https://ariakit.com/reference/composite-provider#orientation) to `vertical` or `horizontal`. This also applies to all components built on [`CompositeItem`](https://ariakit.com/reference/composite-item).
- Fixed composite-based stores generating random IDs during render, which made Next.js reject prerendering with Cache Components. This affected providers and store hooks such as [`TabProvider`](https://ariakit.com/reference/tab-provider) and [`MenuProvider`](https://ariakit.com/reference/menu-provider) without a store ID, and all composite-based providers that receive an `undefined` `id`.
- Fixed [`Disclosure`](https://ariakit.com/reference/disclosure) elements that share a store and receive inline ref callbacks moving `aria-expanded`, and the position of a popup anchored to them, to the first element when they re-render. This applies to all components built on [`Disclosure`](https://ariakit.com/reference/disclosure), including [`MenuButton`](https://ariakit.com/reference/menu-button) and [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure).
- Fixed [`Hovercard`](https://ariakit.com/reference/hovercard) hiding while the pointer rests on another trigger element that shares its store, such as when moving the pointer from one [`Menubar`](https://ariakit.com/reference/menubar) item to the next with a shared [`Menu`](https://ariakit.com/reference/menu), or from one [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) to the next with a shared [`Tooltip`](https://ariakit.com/reference/tooltip). This applies to all components built on [`Hovercard`](https://ariakit.com/reference/hovercard), including [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip).
- Fixed [`Portal`](https://ariakit.com/reference/portal) with [`preserveTabOrder`](https://ariakit.com/reference/portal#preservetaborder) removing its elements from the tab order when focus moved into a same-origin iframe inside the portal, so <kbd>Tab</kbd> and <kbd>Shift</kbd>+<kbd>Tab</kbd> from the iframe skipped the elements around it. This also applies to components that render in a portal with this behavior, such as non-modal [`Popover`](https://ariakit.com/reference/popover).
- Fixed [`Portal`](https://ariakit.com/reference/portal) with [`preserveTabOrder`](https://ariakit.com/reference/portal#preservetaborder) leaving elements inside same-origin iframes out of the tab order after focus left the portal and returned. This also applies to components that render in a portal with this behavior, such as non-modal [`Popover`](https://ariakit.com/reference/popover).
- Fixed [`Radio`](https://ariakit.com/reference/radio) ignoring a selection when its [`checked`](https://ariakit.com/reference/radio#checked) prop is `false` but the radio store still holds its value, such as after the app resets its controlled state.
- Fixed keyboard navigation following the previous order after mounted [`CollectionItem`](https://ariakit.com/reference/collection-item) elements move in the DOM, such as when React reorders items with stable keys. This also applies to all components built on [`CollectionItem`](https://ariakit.com/reference/collection-item), such as [`CompositeItem`](https://ariakit.com/reference/composite-item) and [`ComboboxItem`](https://ariakit.com/reference/combobox-item).
- Fixed [`Hovercard`](https://ariakit.com/reference/hovercard) closing again right after it reopens during its exit transition when the pointer moved outside it just before, such as when a [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) receives keyboard focus at that moment. This applies to all components built on [`Hovercard`](https://ariakit.com/reference/hovercard), including [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip).
- Updated dependencies: `@ariakit/components@0.1.16`, `@ariakit/utils@0.2.3`, `@ariakit/store@0.1.12`, `@ariakit/react-store@0.1.14`, `@ariakit/react-utils@0.2.9`

## 0.7.1

### Supplemental focus styling

Composite widgets now apply `data-focus` to their active item while DOM focus stays on the composite element. This supports virtual focus and hover focus in [`Composite`](https://ariakit.com/reference/composite) and all components built on it. The attribute styles active items in these public components:

- [`Combobox`](https://ariakit.com/reference/combobox), [`ComboboxInput`](https://ariakit.com/reference/combobox-input), and [`ComboboxSelect`](https://ariakit.com/reference/combobox-select).
- [`Menu`](https://ariakit.com/reference/menu), [`MenuList`](https://ariakit.com/reference/menu-list), [`Menubar`](https://ariakit.com/reference/menubar), and [`MenuBar`](https://ariakit.com/reference/menu-bar).
- [`RadioGroup`](https://ariakit.com/reference/radio-group).
- [`SelectList`](https://ariakit.com/reference/select-list) and [`SelectPopover`](https://ariakit.com/reference/select-popover).
- [`TabList`](https://ariakit.com/reference/tab-list).
- [`Toolbar`](https://ariakit.com/reference/toolbar).

Combine native `:focus` with the attribute to style current focus in either mode:

```css
.item:is(:focus, [data-focus]) {
  background-color: Highlight;
}
```

The `data-active-item` attribute keeps its existing behavior and can remain after focus leaves. The new attribute clears when the composite loses focus or the item stops being active. Elements with DOM focus continue to use native `:focus`.

Thanks to [@joseDaKing](https://github.com/joseDaKing) for proposing focus state attributes and [@DaniGuardiola](https://github.com/DaniGuardiola) for discussing how state attributes relate to native CSS selectors.

### Popup interactions after element, portal, and backdrop changes

This update fixes several interactions when an open [`Dialog`](https://ariakit.com/reference/dialog) or [`Popover`](https://ariakit.com/reference/popover) changes its element, portal, backdrop, or dismiss button:

- **Escape closes the last popup first.** A non-modal [`Dialog`](https://ariakit.com/reference/dialog) that moves to a new portal node no longer closes before a popup that opened after it. The same applies to a non-modal [`Popover`](https://ariakit.com/reference/popover) that moves out of a portal.

- **Modal popups disable the earlier popup.** A modal popup now disables an earlier non-modal [`Dialog`](https://ariakit.com/reference/dialog) after that dialog moves to a new portal node. It also disables an earlier non-modal [`Popover`](https://ariakit.com/reference/popover) that moves out of a portal and renders next to it.

- **Later modal dialogs stay usable.** Changing an earlier modal [`Dialog`](https://ariakit.com/reference/dialog)'s [`portal`](https://ariakit.com/reference/dialog#portal) or [`portalElement`](https://ariakit.com/reference/dialog#portalelement) no longer disables a modal dialog that opened after it. Before, both dialogs could become unreachable by pointer and keyboard.

- **New or moved backdrops respond to later popups.** When a non-modal [`Dialog`](https://ariakit.com/reference/dialog) moves out of a portal or gains a [`backdrop`](https://ariakit.com/reference/dialog#backdrop), clicking the backdrop now also closes popups that opened after the dialog. A later modal popup that renders next to the backdrop disables it.

- **Replacement backdrops keep their behavior.** When a non-modal [`Dialog`](https://ariakit.com/reference/dialog)'s [`backdrop`](https://ariakit.com/reference/dialog#backdrop) changes to another element type, the new backdrop closes the dialog on click and gets its `z-index`.

- **Hidden dismiss buttons stay disabled behind later modal popups.** This now works when a modal [`Dialog`](https://ariakit.com/reference/dialog) without a [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss) moves out of a portal beside a later modal popup. It also works when the earlier dialog loses its [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss) while a later modal popup is open. Assistive technology can no longer reach the earlier dialog's hidden dismiss button in these cases.

- **Focus on new page elements keeps the dialog open.** A [`Dialog`](https://ariakit.com/reference/dialog) that has received focus no longer closes when focus moves to an element added after it opened, such as a toast, even after its element type changes through [`render`](https://ariakit.com/reference/dialog#render).

For example, typing a discount below changes the invoice's [`portal`](https://ariakit.com/reference/dialog#portal) prop while both dialogs are open. The discount dialog now stays usable:

```tsx
const [value, setValue] = useState("");
const [discountOpen, setDiscountOpen] = useState(false);

<>
  <Dialog open portal={!value} aria-label="Invoice">
    <button onClick={() => setDiscountOpen(true)}>Add discount</button>
  </Dialog>
  {discountOpen && (
    <Dialog open onClose={() => setDiscountOpen(false)} aria-label="Discount">
      <input
        aria-label="Discount amount"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    </Dialog>
  )}
</>;
```

These changes apply to all components built on [`Dialog`](https://ariakit.com/reference/dialog), including [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`Tooltip`](https://ariakit.com/reference/tooltip), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### `Portal` with fullscreen elements

This update fixes three fullscreen behaviors in [`Portal`](https://ariakit.com/reference/portal):

- **Nested popups stay visible.** If an element inside a parent portal enters fullscreen, nested portals now render inside that fullscreen element. Before, they rendered outside it and were not visible.

- **Page fullscreen keeps portal containers in place.** Calling `document.documentElement.requestFullscreen()` no longer moves default portal containers from `document.body` to `<html>`.

- **Fullscreen inside a portal no longer throws.** An element inside a portal can enter fullscreen without a `HierarchyRequestError`.

For example, click "Enter fullscreen" below, then click "Quality". The [`Popover`](https://ariakit.com/reference/popover) now opens inside the fullscreen player in the modal [`Dialog`](https://ariakit.com/reference/dialog):

```tsx
const playerRef = useRef<HTMLDivElement>(null);

<Dialog open aria-label="Video">
  <div ref={playerRef}>
    <button onClick={() => playerRef.current?.requestFullscreen()}>
      Enter fullscreen
    </button>
    <PopoverProvider>
      <PopoverDisclosure>Quality</PopoverDisclosure>
      <Popover portal aria-label="Quality">
        <button>High</button>
        <button>Low</button>
      </Popover>
    </PopoverProvider>
  </div>
</Dialog>;
```

These changes apply to all components built on [`Portal`](https://ariakit.com/reference/portal), including [`Dialog`](https://ariakit.com/reference/dialog), [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`Tooltip`](https://ariakit.com/reference/tooltip), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### Other updates

- Fixed [`Menu`](https://ariakit.com/reference/menu) moving focus to its first item when that item changed while the menu was open.
- Fixed a [`modal`](https://ariakit.com/reference/menu#modal) [`Menu`](https://ariakit.com/reference/menu) not moving focus to its first enabled item when the focused item became disabled or left the menu.
- Fixed a [`modal`](https://ariakit.com/reference/menu#modal) [`Menu`](https://ariakit.com/reference/menu) that opens again giving its initial focus to the item that received it in an earlier open.
- Fixed [`Popover`](https://ariakit.com/reference/popover) to keep focus on the current element when its position updates while open. This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`Hovercard`](https://ariakit.com/reference/hovercard).
- Fixed [`Portal`](https://ariakit.com/reference/portal) moving a custom container when [`portalElement`](https://ariakit.com/reference/portal#portalelement) changes to `null`, if the container was already in the document when assigned. This applies to all components built on [`Portal`](https://ariakit.com/reference/portal), such as [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover).
- Fixed `CompositeRenderer` leaving the active item out of view after a keyboard move to a far item, or after a popup opened with a far selected item, when the items have different sizes and the renderer has no `itemSize`. This also applies when the browser is zoomed out. Nested lists keep the item in view on each axis when rows scroll their own cells. This applies to all renderers built on `CompositeRenderer`, such as `ComboboxRenderer` and `SelectRenderer`.
- Fixed `CollectionRenderer` updating without end after it measures items of some sizes, such as sizes with a fraction of a pixel, when it has no `itemSize`. This applies to all renderers built on `CollectionRenderer`, such as `ComboboxRenderer` and `SelectRenderer`.
- Fixed overlapping items and active items left out of view after far keyboard moves in virtualized lists inside containers with CSS scaling. This applies to `CollectionRenderer` and all renderers built on it, such as `ComboboxRenderer` and `SelectRenderer`.
- Fixed horizontal virtualized lists becoming empty after scrolling when their content also overflows vertically with hidden overflow.
- Fixed `CompositeRenderer` leaving the active item out of view after a far keyboard move or after a popup opened with a far selected item when the list uses smooth scrolling, its items have different sizes, and the renderer has no `itemSize`. This applies to all renderers built on `CompositeRenderer`, such as `ComboboxRenderer` and `SelectRenderer`.
- Updated dependencies: `@ariakit/utils@0.2.2`, `@ariakit/components@0.1.15`, `@ariakit/react-store@0.1.13`, `@ariakit/react-utils@0.2.8`, `@ariakit/store@0.1.11`

## 0.7.0

### Changed the cleanups of the dialog tree utilities

**BREAKING** if you import `markTreeOutside` from `@ariakit/react-components/dialog/utils/mark-tree-outside`, `markAndDisableTreeOutside` from `@ariakit/react-components/dialog/utils/disable-tree`, or the cleanup helpers from `@ariakit/react-components/dialog/utils/tree-cleanup`.

These helpers are intended for internal dialog tree management. `markTreeOutside` and `markAndDisableTreeOutside` now return their cleanups keyed by element instead of a restore function, and accept the cleanups of a previous call so that they can update the tree without restoring it first. Pass the returned cleanups to `restoreCleanups` to restore the tree. The `addElementMarkCleanup` and `addAncestorMarkCleanup` helpers now receive a `walk` from `startCleanupWalk` instead of a `cleanups` array.

Before:

```ts
import { markTreeOutside } from "@ariakit/react-components/dialog/utils/mark-tree-outside";

const restore = markTreeOutside(id, elements);
restore();
```

After:

```ts
import { markTreeOutside } from "@ariakit/react-components/dialog/utils/mark-tree-outside";
import { restoreCleanups } from "@ariakit/react-components/dialog/utils/tree-cleanup";

const cleanups = markTreeOutside(id, elements);
restoreCleanups(cleanups);
```

Thanks to [@jonastreub](https://github.com/jonastreub) for reporting the issue and proposing the approach that informed this solution.

### `ComboboxSelect` popup focus and selection

[`ComboboxSelect`](https://ariakit.com/reference/combobox-select) now keeps keyboard moves made while its [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) is still positioning. When nothing is selected, opening the popup no longer moves focus to an earlier element such as [`ComboboxDismiss`](https://ariakit.com/reference/combobox-dismiss). A popup with [`portal`](https://ariakit.com/reference/combobox-popover#portal) also opens without activating its first item in this case.

The selected item is now centered when the popup opens again, including when the focused select opens a popup with [`autoFocusOnShow`](https://ariakit.com/reference/combobox-popover#autofocusonshow) set to `false`, or when the same store is passed to [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider) and to only one of [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) or [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).

[`resetOnEscape`](https://ariakit.com/reference/combobox-popover#resetonescape) now restores the correct selected value when an arrow key opens the popup, or when typing on the closed select changes the value before the popup opens.

### `Combobox` keyboard support in shadow roots

[`Combobox`](https://ariakit.com/reference/combobox) and [`ComboboxInput`](https://ariakit.com/reference/combobox-input) inside a shadow root now activate the first matching item when typing with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect), so <kbd>Enter</kbd> submits that item instead of the typed text. [`ComboboxList`](https://ariakit.com/reference/combobox-list) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) now return focus to the combobox so arrow keys can move the active item.

[`ComboboxSelect`](https://ariakit.com/reference/combobox-select) inside a shadow root now handles arrow keys and <kbd>Escape</kbd> while its popup is open. <kbd>Escape</kbd> also closes a popup that has a search input and stays in the shadow root.

The <kbd>Escape</kbd> fix applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog) whose disclosure is in a shadow root, including [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`Tooltip`](https://ariakit.com/reference/tooltip), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### Reliable `Escape` handling in popups

Pressing <kbd>Escape</kbd> now closes a nested [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) without also closing its parent [`Dialog`](https://ariakit.com/reference/dialog) or an unrelated dialog. This also works when React renders into `document`, as in the Next.js App Router.

When a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) and a non-modal [`Dialog`](https://ariakit.com/reference/dialog) or a [`Tooltip`](https://ariakit.com/reference/tooltip) outside its React ancestry are open together, <kbd>Escape</kbd> now closes them in the correct order. This order stays correct when React replaces an open dialog's element or when an open dialog in another root, such as a shadow root, has the same `id`.

The [`hideOnEscape`](https://ariakit.com/reference/dialog#hideonescape) and [`onClose`](https://ariakit.com/reference/dialog#onclose) callbacks no longer run more than once for one <kbd>Escape</kbd>, including when a combobox or select has an active item or when [`onClose`](https://ariakit.com/reference/dialog#onclose) prevents the close.

These fixes apply to all components built on [`Dialog`](https://ariakit.com/reference/dialog), including [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`Tooltip`](https://ariakit.com/reference/tooltip), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### `Dialog` keeps its state when a close is prevented

When [`onClose`](https://ariakit.com/reference/dialog#onclose) prevents a close requested through the [`hide`](https://ariakit.com/reference/use-dialog-store#hide), [`setOpen`](https://ariakit.com/reference/use-dialog-store#setopen-1), or [`toggle`](https://ariakit.com/reference/use-dialog-store#toggle) functions of the dialog's store, [`Dialog`](https://ariakit.com/reference/dialog) now preserves its [`open`](https://ariakit.com/reference/use-dialog-store#open) state. This includes closes on <kbd>Escape</kbd>, on interactions outside the dialog, and from a disclosure button or an item that hides the popup on click. Popups keep their active item and position, so later keyboard moves still scroll the active item into view.

Close requests from a combobox store linked to a [`Menu`](https://ariakit.com/reference/menu) or [`Dialog`](https://ariakit.com/reference/dialog), such as clicking a [`ComboboxItem`](https://ariakit.com/reference/combobox-item), also keep the search value and active item when prevented. This includes a menu inside a [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider) and a combobox that receives the dialog store through the [`disclosure`](https://ariakit.com/reference/combobox-provider#disclosure) prop.

This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), including [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`Tooltip`](https://ariakit.com/reference/tooltip), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and [`SelectPopover`](https://ariakit.com/reference/select-popover).

For these close requests, [`onClose`](https://ariakit.com/reference/dialog#onclose) now runs before the [`open`](https://ariakit.com/reference/use-dialog-store#open) state changes. Call `event.preventDefault()` to keep the dialog open, since reopening it from [`onClose`](https://ariakit.com/reference/dialog#onclose) no longer has any effect.

```tsx
<Dialog onClose={(event) => event.preventDefault()} />
```

### Other updates

- Fixed [`Composite`](https://ariakit.com/reference/composite) replaying an earlier focus move when its provider remounts with an external store. This applies to components built on it, including [`Menu`](https://ariakit.com/reference/menu), which could scroll the page when a submenu reopened. Thanks to [@blowery](https://github.com/blowery).
- Improved the performance of [`modal`](https://ariakit.com/reference/dialog#modal) dialogs when a nested dialog opens or closes, which made a pointer sweep across the submenus of a modal menu about 4 times faster in a benchmark with 5,000 elements outside the menu. This applies to all components built on [`Dialog`](https://ariakit.com/reference/dialog), such as a [`modal`](https://ariakit.com/reference/menu#modal) [`Menu`](https://ariakit.com/reference/menu) with submenus. Thanks to [@jonastreub](https://github.com/jonastreub).
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) inside a shadow root not setting the `data-focus-visible` attribute or calling [`onFocusVisible`](https://ariakit.com/reference/focusable#onfocusvisible) on keyboard focus. This applies to all components built on [`Focusable`](https://ariakit.com/reference/focusable), such as [`Button`](https://ariakit.com/reference/button) and [`Combobox`](https://ariakit.com/reference/combobox).
- Fixed [`MenuButton`](https://ariakit.com/reference/menu-button) not opening its [`Menu`](https://ariakit.com/reference/menu) on click when the React Compiler compiled the Ariakit source.
- Updated dependencies: `@ariakit/components@0.1.14`, `@ariakit/react-utils@0.2.7`, `@ariakit/react-store@0.1.12`

## 0.6.1

### More HTML helpers for `Role`

[`Role`](https://ariakit.com/reference/role) now includes helpers for standard HTML elements such as `kbd`, `hr`, `code`, `main`, `fieldset`, and `table` in React and Solid. Each helper renders its named element and accepts its native props and ref, with the same composition options as existing helpers.

```tsx
<Role.kbd>⌘K</Role.kbd>
<Role.hr />
<Role.time dateTime="2026-09-09">September 9</Role.time>
```

### Arrow keys in vertical menubars

Menus inside a [`Menubar`](https://ariakit.com/reference/menubar) with `orientation="vertical"` now open beside their [`MenuButton`](https://ariakit.com/reference/menu-button) instead of below it, so <kbd>ArrowRight</kbd> opens the menu and <kbd>ArrowLeft</kbd> closes it. A [`MenuButtonArrow`](https://ariakit.com/reference/menu-button-arrow) on that button points to the same side. In a right-to-left layout, pass `placement="left-start"` so the menu still opens away from the menubar.

```tsx
<Ariakit.Menubar orientation="vertical">
  <Ariakit.MenuProvider>
    <Ariakit.MenuItem render={<Ariakit.MenuButton />}>File</Ariakit.MenuItem>
    <Ariakit.Menu>
      <Ariakit.MenuItem>New</Ariakit.MenuItem>
    </Ariakit.Menu>
  </Ariakit.MenuProvider>
</Ariakit.Menubar>
```

Each menu settles its placement when its store is created, so a menubar or parent menu that turns vertical afterwards leaves its menus below their items, with no arrow key that opens them. A menu whose store is linked to another [`store`](https://ariakit.com/reference/menu-provider#store) created outside its parent menu or menubar behaves the same way. Earlier versions moved a submenu in both cases. Pass a [`placement`](https://ariakit.com/reference/menu-provider#placement) to control it.

A menu that shares state with a [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider) now keeps its own placement, so set the [`placement`](https://ariakit.com/reference/menu-provider#placement) on the menu rather than on the combobox.

### Other updates

- Fixed [`Command`](https://ariakit.com/reference/command) keyboard activation with `Enter` and `Space` in Vitest's default jsdom environment. This affects all components built on [`Command`](https://ariakit.com/reference/command), including [`Button`](https://ariakit.com/reference/button) and [`MenuButton`](https://ariakit.com/reference/menu-button). Thanks to [@cloud-walker](https://github.com/cloud-walker).
- Fixed arrow keys in controls inside a [`Menu`](https://ariakit.com/reference/menu) moving focus to another [`Menubar`](https://ariakit.com/reference/menubar) item or closing a submenu instead of preserving focus and text editing.
- Fixed ArrowDown and ArrowUp moving in reverse order from an open menu in a vertical RTL [`Menubar`](https://ariakit.com/reference/menubar).
- Fixed [`PopoverArrow`](https://ariakit.com/reference/popover-arrow) keeping the colors it read when the popover first rendered, so an arrow opened after a theme change no longer shows the previous theme's fill and stroke. This also applies to components built on it, such as [`TooltipArrow`](https://ariakit.com/reference/tooltip-arrow) and [`MenuArrow`](https://ariakit.com/reference/menu-arrow).
- Updated dependencies: `@ariakit/components@0.1.13`, `@ariakit/utils@0.2.1`, `@ariakit/react-store@0.1.11`, `@ariakit/react-utils@0.2.6`, `@ariakit/store@0.1.10`

## 0.6.0

### Removed `dialog/utils/prepend-hidden-dismiss`

**BREAKING** if you import `prependHiddenDismiss` from `@ariakit/react-components/dialog/utils/prepend-hidden-dismiss`.

Modal dialogs render their visually hidden dismiss button next to the dialog now, instead of prepending it into the dialog element, so this module no longer exists.

Before:

```ts
import { prependHiddenDismiss } from "@ariakit/react-components/dialog/utils/prepend-hidden-dismiss";
```

After:

```ts
// No replacement. The dialog renders the button on its own.
```

### Modal popups render their fallback dismiss button next to the popup

A modal [`Dialog`](https://ariakit.com/reference/dialog) with no [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss) renders a visually hidden dismiss button, so that assistive technology users who can't press Escape or click outside aren't trapped. That button used to be the first child of the popup element. It now renders next to it, still inside the modal context.

This means a popup whose role doesn't allow a `button` among its owned elements no longer has one. It applies to every component built on [`Dialog`](https://ariakit.com/reference/dialog), including [`SelectPopover`](https://ariakit.com/reference/select-popover) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), which render with `role="listbox"` by default.

The button is still visually hidden and still isn't reachable with Tab, so this is only visible to code that looks for it in the DOM, such as a CSS selector matching the popup's first child, or a test that queries for a button within the popup.

Thanks to [@afercia](https://github.com/afercia) for reporting the issue.

### Other updates

- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) keeping the previously active option highlighted for one frame after the filtered list changes. The same fix applies to all components built on [`CollectionItem`](https://ariakit.com/reference/collection-item), such as [`SelectItem`](https://ariakit.com/reference/select-item) and [`MenuItem`](https://ariakit.com/reference/menu-item). Thanks to [@ItaiYosephi](https://github.com/ItaiYosephi).
- Fixed [`ComboboxItem`](https://ariakit.com/reference/combobox-item) to resolve its automatic role from its own explicit combobox store.
- Fixed [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) rendering an invalid `listbox` role around a nested [`ComboboxList`](https://ariakit.com/reference/combobox-list) that carries a different popup role, and dropping its own role when an unrelated element with `role="listbox"` renders inside it.
- Fixed [`ComboboxGroup`](https://ariakit.com/reference/combobox-group) and [`ComboboxRow`](https://ariakit.com/reference/combobox-row) to use `rowgroup` and `row` roles when the nearest [`ComboboxList`](https://ariakit.com/reference/combobox-list) is a grid.
- Fixed [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) staying open when clicking a `Tag` from a tag list that mounted while the popup was open, which happened when the application passed its own `unstable_treeSnapshotKey` to the popup.
- Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item) and components built on it, such as [`MenuItem`](https://ariakit.com/reference/menu-item) and [`ComboboxItem`](https://ariakit.com/reference/combobox-item), to honor the innermost [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled) value during keyboard navigation.
- Fixed [`Composite`](https://ariakit.com/reference/composite) carrying out a pending [`move`](https://ariakit.com/reference/use-composite-store#move) request after [`setActiveId`](https://ariakit.com/reference/use-composite-store#setactiveid) changes the active item, including when a later update sets the active item back to the one the request asked for. This affects all components built on [`Composite`](https://ariakit.com/reference/composite), including [`Toolbar`](https://ariakit.com/reference/toolbar) and [`Menubar`](https://ariakit.com/reference/menubar).
- Fixed [`Composite`](https://ariakit.com/reference/composite) replaying an earlier [`move`](https://ariakit.com/reference/use-composite-store#move) call, taking focus and scrolling the page, when it is mounted again or when the [`composite`](https://ariakit.com/reference/composite#composite-1) prop switches back on. This also applies to all components built on it, such as [`Menu`](https://ariakit.com/reference/menu) and [`Toolbar`](https://ariakit.com/reference/toolbar).
- Fixed the element rendered by the [`backdrop`](https://ariakit.com/reference/dialog#backdrop) prop on [`Dialog`](https://ariakit.com/reference/dialog), and every component built on it such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), never receiving the `hidden` attribute while it was hidden.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog), and every component built on it such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), recreating its contents when the [`backdrop`](https://ariakit.com/reference/dialog#backdrop) prop changed between a falsy and a truthy value.
- Fixed modal [`Dialog`](https://ariakit.com/reference/dialog), and every component built on it such as [`Menu`](https://ariakit.com/reference/menu), skipping the fallback dismiss button when a popup nested inside it renders a dismiss button of its own, and not updating the fallback when a [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss) mounts or unmounts while the dialog stays open.
- Fixed [`Menu`](https://ariakit.com/reference/menu) to remove `aria-labelledby` when its disclosure is replaced by an element without an `id`.
- Fixed modal [`Menu`](https://ariakit.com/reference/menu) losing the accessible name provided by its [`MenuButton`](https://ariakit.com/reference/menu-button), and exposing a `button` among the owned elements of the element with `role="menu"`. Thanks to [@afercia](https://github.com/afercia), [@ciampo](https://github.com/ciampo), [@mxp-qk](https://github.com/mxp-qk), [@snowystinger](https://github.com/snowystinger), [@ashleyryan](https://github.com/ashleyryan), [@LFDanLu](https://github.com/LFDanLu), [@nataliadiak](https://github.com/nataliadiak), and [@dilipom13](https://github.com/dilipom13).
- Fixed [`Select`](https://ariakit.com/reference/select) and [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) losing descendant state when the `name` prop changes between empty and nonempty.
- Updated dependencies: `@ariakit/components@0.1.12`

## 0.5.0

### `TagList` renders the listbox element

**BREAKING** if you're rendering `TagInput` or any other element inside `TagList`.

The `TagList` component now renders the listbox element itself. Previously it rendered a separate, visually empty element that referenced the tags with `aria-owns`, which Safari does not support well.

Because the `listbox` role accepts only options as children, `TagInput` must now be rendered as a sibling of `TagList`. The new `TagControl` component wraps both and is styled as the input field, and a `display: contents` style on `TagList` keeps the tags and the input on a single shared layout.

Before:

```tsx
<TagList className="tag-list">
  {values.map((value) => (
    <Tag key={value} value={value}>
      {value}
    </Tag>
  ))}
  <TagInput />
</TagList>
```

After:

```tsx
<TagControl className="tag-list">
  <TagList style={{ display: "contents" }}>
    {values.map((value) => (
      <Tag key={value} value={value}>
        {value}
      </Tag>
    ))}
  </TagList>
  <TagInput />
</TagControl>
```

`TagControl` takes over the two behaviors that used to live on `TagList`: clicking the field focuses the input, and the undo and redo shortcuts are handled there. Both now cover the tags and the input from a single element, so render a `TagControl` if you rely on either.

Because the tags and the input are separate widgets for assistive technologies, `TagControl` renders a `group` element that keeps them together, and the tag label component, renamed to `TagLabel` in this release, names the group along with the tag list and the input.

`TagInput` no longer inherits the store from `TagList`. It inherits it from `TagControl` instead, so pass the `store` prop to `TagControl` when you're not using `TagProvider`.

The tags must also be direct children of `TagList` now. `aria-owns` referenced them by id, so any element between `TagList` and the tags used to be irrelevant. Such an element can now stop assistive technologies from seeing the tags as options of the listbox.

### Renamed `TagListLabel` to `TagLabel`

**BREAKING** if you're using the `TagListLabel` component.

The label doesn't belong to the tag list alone. It labels the `TagInput` element and provides the accessible name for both the listbox element rendered by `TagList` and the group element rendered by `TagControl`, so it's now called `TagLabel` and its module moved to `@ariakit/react-components/tag/tag-label`.

Before:

```tsx
import { TagListLabel } from "@ariakit/react-components/tag/tag-list-label";

<TagListLabel>Invitees</TagListLabel>;
```

After:

```tsx
import { TagLabel } from "@ariakit/react-components/tag/tag-label";

<TagLabel>Invitees</TagLabel>;
```

The `useTagListLabel` hook and the `TagListLabelOptions` and `TagListLabelProps` types were renamed to `useTagLabel`, `TagLabelOptions` and `TagLabelProps` as well.

### Keyboard activation dispatches a `PointerEvent`

The click that [`Command`](https://ariakit.com/reference/command) synthesizes for `Enter` and `Space` on an element that isn't natively clickable is now a `PointerEvent` built by the window that owns the element, reporting `pointerId: -1` and an empty `pointerType`. That is what Chromium, Firefox, and WebKit dispatch for a click no pointer caused, so a handler reading `event.pointerType` or checking `event instanceof PointerEvent` now sees the same shape it sees on a native button.

```tsx
<Ariakit.Button
  render={<div />}
  onClick={(event) => {
    // After Enter or Space: was false, now true.
    event.nativeEvent instanceof PointerEvent;
  }}
/>
```

This reaches every component built on [`Command`](https://ariakit.com/reference/command): [`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), [`Radio`](https://ariakit.com/reference/radio), [`CompositeItem`](https://ariakit.com/reference/composite-item), [`MenuItem`](https://ariakit.com/reference/menu-item), [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox), [`MenuItemRadio`](https://ariakit.com/reference/menu-item-radio), [`ComboboxItem`](https://ariakit.com/reference/combobox-item), [`SelectItem`](https://ariakit.com/reference/select-item), [`Tab`](https://ariakit.com/reference/tab), [`ToolbarItem`](https://ariakit.com/reference/toolbar-item), [`ToolbarContainer`](https://ariakit.com/reference/toolbar-container), [`Disclosure`](https://ariakit.com/reference/disclosure), [`DialogDisclosure`](https://ariakit.com/reference/dialog-disclosure), [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss), [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure), [`PopoverDismiss`](https://ariakit.com/reference/popover-dismiss), [`HovercardDisclosure`](https://ariakit.com/reference/hovercard-disclosure), [`HovercardDismiss`](https://ariakit.com/reference/hovercard-dismiss), [`MenuButton`](https://ariakit.com/reference/menu-button), [`MenuDismiss`](https://ariakit.com/reference/menu-dismiss), [`Select`](https://ariakit.com/reference/select), [`SelectDismiss`](https://ariakit.com/reference/select-dismiss), [`ComboboxSelect`](https://ariakit.com/reference/combobox-select), [`ComboboxCancel`](https://ariakit.com/reference/combobox-cancel), [`ComboboxDisclosure`](https://ariakit.com/reference/combobox-disclosure), [`ComboboxDismiss`](https://ariakit.com/reference/combobox-dismiss), [`FormSubmit`](https://ariakit.com/reference/form-submit), [`FormReset`](https://ariakit.com/reference/form-reset), [`FormPush`](https://ariakit.com/reference/form-push), [`FormRemove`](https://ariakit.com/reference/form-remove), [`FormCheckbox`](https://ariakit.com/reference/form-checkbox), and [`FormRadio`](https://ariakit.com/reference/form-radio).

### Other updates

- Fixed [`ComboboxItem`](https://ariakit.com/reference/combobox-item) so an explicit [`focusOnHover`](https://ariakit.com/reference/combobox-item#focusonhover) boolean or callback value neither activates an item on hover nor clears the active item on hover end while the combobox is closed.
- Fixed [`ComboboxList`](https://ariakit.com/reference/combobox-list) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), which builds on it, not moving focus back to the combobox when the list itself receives focus and the document contains a form named `activeElement`.
- Fixed keyboard activation on non-native [`Command`](https://ariakit.com/reference/command) elements and components built on [`Command`](https://ariakit.com/reference/command), such as [`Button`](https://ariakit.com/reference/button), so their synthetic clicks use the element's owner window for `view` and are composed.
- Fixed [`Composite`](https://ariakit.com/reference/composite) and components built on it, such as [`Menu`](https://ariakit.com/reference/menu) and [`Toolbar`](https://ariakit.com/reference/toolbar), building the events they synthesize with the outer window's constructors, so an item inside a same-origin iframe received events that failed `instanceof` against that frame's own interfaces.
- Fixed [`Portal`](https://ariakit.com/reference/portal) and components built on it, such as [`Tooltip`](https://ariakit.com/reference/tooltip), as well as [`Combobox`](https://ariakit.com/reference/combobox), when the document contains a form named `defaultView`.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) throwing instead of opening when it renders a form with a control named `self`, `document`, or `ownerDocument`, and on Safari throwing before the dialog was ever opened, so the page failed without anyone interacting with it.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) and components built on it, such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), pulling focus back from an element the application focused outside them during placement when the document contains a form named `activeElement`.
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) and components built on it, such as [`Tab`](https://ariakit.com/reference/tab) and [`Button`](https://ariakit.com/reference/button), so a middle click no longer opens the destination of a [`disabled`](https://ariakit.com/reference/focusable#disabled) element rendered as a link, including one kept reachable by [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled), which [`Tab`](https://ariakit.com/reference/tab) enables by default.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) and components built on it, such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), failing to return focus to the element that opened it when the document contains a form named `activeElement`.
- Fixed [`SelectItem`](https://ariakit.com/reference/select-item) so an authored [`focusOnHover`](https://ariakit.com/reference/select-item#focusonhover) callback no longer runs while the select is closed, keeping its side effects from activating an item, changing the value, or moving focus in a collapsed always-visible [`SelectList`](https://ariakit.com/reference/select-list). Thanks to [@waterWang](https://github.com/waterWang).
- Fixed [`Tab`](https://ariakit.com/reference/tab) not receiving DOM focus when the selected tab changes while another tab holds focus and the document contains a form named `activeElement`.
- Fixed [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor), [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor), and [`MenuButton`](https://ariakit.com/reference/menu-button) to respect the resolved [`disabled`](https://ariakit.com/reference/focusable#disabled) and [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled) state on hover in any composition order. Thanks to [@btzr-io](https://github.com/btzr-io) and [@mayank99](https://github.com/mayank99).
- Updated dependencies: `@ariakit/utils@0.2.0`, `@ariakit/components@0.1.11`, `@ariakit/react-store@0.1.10`, `@ariakit/react-utils@0.2.5`, `@ariakit/store@0.1.9`

## 0.4.1

### Composite element state

Composite stores now expose the [`compositeElement`](https://ariakit.com/reference/use-composite-store) state and [`setCompositeElement`](https://ariakit.com/reference/use-composite-store#setcompositeelement) method. The new [`compositeElementInFocusOrder`](https://ariakit.com/reference/composite-provider#compositeelementinfocusorder) option controls whether arrow key navigation can move focus to the composite element:

```tsx
<CompositeProvider compositeElementInFocusOrder>
  <Composite>
    <CompositeItem>Item 1</CompositeItem>
    <CompositeItem>Item 2</CompositeItem>
  </Composite>
</CompositeProvider>
```

These APIs are also available on stores for [`Combobox`](https://ariakit.com/reference/combobox), [`Menu`](https://ariakit.com/reference/menu), [`Menubar`](https://ariakit.com/reference/menubar), [`Radio`](https://ariakit.com/reference/radio), [`Select`](https://ariakit.com/reference/select), [`Tab`](https://ariakit.com/reference/tab), and [`Toolbar`](https://ariakit.com/reference/toolbar) widgets.

### `ComboboxSelect` popups take focus on every open

A [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) that belongs to a [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) now takes focus whenever it opens, including when it is opened with [`defaultOpen`](https://ariakit.com/reference/combobox-provider#defaultopen) or programmatically while focus is somewhere else. Previously, unless the popup rendered a [`ComboboxInput`](https://ariakit.com/reference/combobox-input), it took focus only when the select itself was focused, so a popup that opened any other way left the user outside an open listbox, with no keyboard navigation and with the selected item still out of view.

```tsx
<ComboboxProvider defaultOpen defaultSelectedValue="Watermelon">
  <ComboboxSelect />
  <ComboboxPopover>
    <ComboboxItem value="Apple" />
    {/* Watermelon becomes the active item, ready for the arrow keys. */}
    <ComboboxItem value="Watermelon" />
  </ComboboxPopover>
</ComboboxProvider>
```

A popup that opens outside the viewport is now scrolled into view, since taking focus is what moves the page. To keep a popup from taking focus, and with it the scroll, pass [`autoFocusOnShow={false}`](https://ariakit.com/reference/combobox-popover#autofocusonshow).

### Explicitly undefined props no longer override computed defaults

Passing `undefined` to a component prop now behaves exactly like omitting it, so the component keeps the value it computes for itself.

This mainly affects wrapper components that forward optional props positionally, which is the common way to wrap an Ariakit component:

```tsx
function MyHovercard({ autoFocusOnShow, ...props }: MyHovercardProps) {
  return <Ariakit.Hovercard autoFocusOnShow={autoFocusOnShow} {...props} />;
}
```

Rendering `<MyHovercard />` no longer forces [`autoFocusOnShow`](https://ariakit.com/reference/hovercard#autofocusonshow) to `true` on [`Hovercard`](https://ariakit.com/reference/hovercard), so hovering the anchor stops pulling keyboard focus into the card. The same applies to every prop a component computes for itself, including [`focusable`](https://ariakit.com/reference/tab-panel#focusable) on [`TabPanel`](https://ariakit.com/reference/tab-panel), [`clickOnEnter`](https://ariakit.com/reference/checkbox#clickonenter) on [`Checkbox`](https://ariakit.com/reference/checkbox), and `children`, `role`, `type` and `aria-*` fallbacks, so it is worth auditing wrappers that forward props positionally.

An explicitly defined value still wins, so `<Hovercard autoFocusOnShow={false} />` keeps working as before.

### Other updates

- Changed [`Dialog`](https://ariakit.com/reference/dialog) to scroll its initially focused element just far enough to become visible, rather than centering it.
- Changed [`Dialog`](https://ariakit.com/reference/dialog) and components built on it, such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), to keep a mounted [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure) or similar trigger as the opener when shown programmatically, instead of the element that happened to have focus, which also means the content is positioned against that trigger and returns focus to it when it closes.
- Fixed [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) to center the initially selected item when its popup opens.
- Fixed [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) and [`Combobox`](https://ariakit.com/reference/combobox) moving DOM focus off the collapsed control and into their popup, which was visible when the options stayed on screen next to it, such as with an [`alwaysVisible`](https://ariakit.com/reference/combobox-list#alwaysvisible) [`ComboboxList`](https://ariakit.com/reference/combobox-list).
- Fixed [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) reporting `aria-expanded="false"` while its popup was open.
- Updated experimental component hooks to preserve properties whose values are `undefined` in their returned props unless removing them is required to protect a later computed default.
- Fixed composite widgets scrolling the page while their popup was still being positioned, which affects [`Combobox`](https://ariakit.com/reference/combobox), [`Select`](https://ariakit.com/reference/select) and [`Menu`](https://ariakit.com/reference/menu). The page still moves when that is the only way to bring the item into view, such as a popup taller than the viewport.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) and components built on it, such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), overwriting the element assigned with [`setDisclosureElement`](https://ariakit.com/reference/use-disclosure-store#setdisclosureelement) when they open.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) and components built on it, such as [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), so delayed auto-focus no longer pulls focus back after focus has moved outside the dialog.
- Fixed components such as [`Button`](https://ariakit.com/reference/button) and [`Checkbox`](https://ariakit.com/reference/checkbox) copying inherited enumerable `Object.prototype` properties onto the element they render.
- Fixed [`MenuItem`](https://ariakit.com/reference/menu-item) hover focus so partially visible menubar and submenu items no longer scroll the page or menu under the pointer.
- Fixed [`Menu`](https://ariakit.com/reference/menu) to preserve DOM focus and bring a logical item into view when React replaces its element while the popup is positioning.
- Fixed `mergeProps` so an own `__proto__` prop cannot replace the merged props object's prototype in rendered [`Role`](https://ariakit.com/reference/role) elements.
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) components, including [`CompositeItem`](https://ariakit.com/reference/composite-item) and [`ToolbarItem`](https://ariakit.com/reference/toolbar-item), not receiving [`data-focus-visible`](https://ariakit.com/guide/styling#data-focus-visible) on modified navigation keys such as `Alt+ArrowDown` between composite items or `Ctrl+Home` on a grid.
- Fixed focus and scroll moving into a popup before a custom [`updatePosition`](https://ariakit.com/reference/popover#updateposition) that calls the supplied default function has finished its own work, which affects [`Popover`](https://ariakit.com/reference/popover) and components built on it such as [`Menu`](https://ariakit.com/reference/menu) and [`Select`](https://ariakit.com/reference/select).
- Fixed components such as [`Button`](https://ariakit.com/reference/button) and [`Checkbox`](https://ariakit.com/reference/checkbox) treating values carried by a `__proto__` prop passed directly to them, such as one coming from parsed JSON, as props they were never given.
- Fixed [`Checkbox`](https://ariakit.com/reference/checkbox) and other components composed with [`render`](https://ariakit.com/reference/checkbox#render) to preserve computed props when a render element receives `undefined`. Thanks to [@Jackardios](https://github.com/Jackardios).
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) treating Safari's `Option+Tab` navigation as a pointer interaction, so components built on it such as [`Button`](https://ariakit.com/reference/button) and [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) now receive [`data-focus-visible`](https://ariakit.com/guide/styling#data-focus-visible) when focus reaches them that way. On macOS, `Option+Tab` is how Safari moves focus between all focusable elements while the system keyboard navigation setting is off.
- Updated dependencies: `@ariakit/components@0.1.10`, `@ariakit/react-utils@0.2.4`, `@ariakit/utils@0.1.6`, `@ariakit/react-store@0.1.9`, `@ariakit/store@0.1.8`

## 0.4.0

### Removed the experimental offscreen item modules

**BREAKING** if you're importing from `@ariakit/react-components/collection/collection-item-offscreen`, `@ariakit/react-components/composite/composite-item-offscreen`, `@ariakit/react-components/combobox/combobox-item-offscreen`, or `@ariakit/react-components/select/select-item-offscreen`, or if you're importing the `getItemRole` helper from `@ariakit/react-components/combobox/combobox-item`.

These experimental modules rendered lightweight placeholders for items outside the scrolling viewport, controlled by the `offscreenMode` and `offscreenRoot` props. They have been removed along with the `data-offscreen`, `data-offscreen-id`, and `data-typeahead-text` attributes they produced, so typeahead no longer collects candidates from those placeholders.

The `getItemRole` helper, which was only exported for these modules, is no longer exported from `@ariakit/react-components/combobox/combobox-item`.

Use the regular [`CollectionItem`](https://ariakit.com/reference/collection-item), [`CompositeItem`](https://ariakit.com/reference/composite-item), [`ComboboxItem`](https://ariakit.com/reference/combobox-item), and [`SelectItem`](https://ariakit.com/reference/select-item) components instead. For long lists, render items through `CollectionRenderer`, `CompositeRenderer`, `ComboboxRenderer`, or `SelectRenderer` to virtualize them.

Before:

```tsx
import { ComboboxItem } from "@ariakit/react-components/combobox/combobox-item-offscreen";

<ComboboxItem value={value} offscreenMode="passive" offscreenRoot={listRef} />;
```

After:

```tsx
import { ComboboxItem } from "@ariakit/react-components/combobox/combobox-item";

<ComboboxItem value={value} />;
```

### New Combobox Select components

Added [`ComboboxSelect`](https://ariakit.com/reference/combobox-select), [`ComboboxSelectLabel`](https://ariakit.com/reference/combobox-select-label), [`ComboboxSelectArrow`](https://ariakit.com/reference/combobox-select-arrow), [`ComboboxInput`](https://ariakit.com/reference/combobox-input), [`ComboboxSelectedValue`](https://ariakit.com/reference/combobox-selected-value), [`ComboboxItemSelected`](https://ariakit.com/reference/combobox-item-selected), [`ComboboxDismiss`](https://ariakit.com/reference/combobox-dismiss), and [`ComboboxHeading`](https://ariakit.com/reference/combobox-heading). Together, these APIs let standard and filterable selects use one Combobox store:

```tsx
<ComboboxProvider>
  <ComboboxSelectLabel>Favorite fruit</ComboboxSelectLabel>
  <ComboboxSelect />
  <ComboboxPopover>
    <ComboboxLabel>Search fruits</ComboboxLabel>
    <ComboboxInput />
    <ComboboxList>
      <ComboboxItem value="Apple" />
      <ComboboxItem value="Banana" />
    </ComboboxList>
  </ComboboxPopover>
</ComboboxProvider>
```

For filterable selects, the Combobox store now distinguishes the text in the input from its [`selectedValue`](https://ariakit.com/reference/combobox-provider#selectedvalue) state. Use [`inputValue`](https://ariakit.com/reference/combobox-provider#inputvalue), [`defaultInputValue`](https://ariakit.com/reference/combobox-provider#defaultinputvalue), and [`setInputValue`](https://ariakit.com/reference/combobox-provider#setinputvalue) to control this text, [`resetInputValue`](https://ariakit.com/reference/use-combobox-store#resetinputvalue) to restore its initial value, and [`ComboboxInputValue`](https://ariakit.com/reference/combobox-input-value) to read it from the component tree.

The Combobox store also gained the [`selectOnMove`](https://ariakit.com/reference/combobox-provider#selectonmove) option, which selects the active item while moving through the list with the popover open. It now exposes the `inputElement`, `labelElement`, `selectElement`, and `selectLabelElement` state, along with their respective setters.

To make keyboard selection previews easy to cancel, [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) now supports a [`resetOnEscape`](https://ariakit.com/reference/combobox-popover#resetonescape) prop. It defaults to [`selectOnMove`](https://ariakit.com/reference/combobox-provider#selectonmove) and restores the selected value captured before the first item movement when the popover accepts Escape and its cancelable close event isn't prevented. Selection changes made before any item movement become part of the value Escape restores.

Filterable selects built with these APIs are also more efficient. In a 243-option benchmark, restoring the full list after clearing the filter with one Combobox store reduced scripting time by 50% and total time by 43% compared with separate Select and Combobox stores.

Thanks to [@lessp](https://github.com/lessp) for reporting the performance issue, [@patrikholcak](https://github.com/patrikholcak) for investigating it, and [@georgekaran](https://github.com/georgekaran) for providing the workaround and investigating the shared Combobox and Select behavior.

### Added `MenuAnchor`, `SelectAnchor`, and `ComboboxAnchor`

Added [`MenuAnchor`](https://ariakit.com/reference/menu-anchor), [`SelectAnchor`](https://ariakit.com/reference/select-anchor), and [`ComboboxAnchor`](https://ariakit.com/reference/combobox-anchor) components. These components take precedence over their respective disclosure or combobox elements:

```tsx
<MenuProvider>
  <MenuButton>Actions</MenuButton>
  <MenuAnchor>Position the menu here</MenuAnchor>
  <Menu>Menu items</Menu>
</MenuProvider>
```

### Close popups across existing same-origin iframe boundaries

The [`Dialog`](https://ariakit.com/reference/dialog), [`Popover`](https://ariakit.com/reference/popover), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`Tooltip`](https://ariakit.com/reference/tooltip) components now close when focus moves from an embedded same-origin popup to an ancestor document or a pointer interaction occurs in an existing sibling frame. Focus stays on the outside target, interactions in contained frames stay inside, and true browser or application window blur remains ignored.

Thanks to [@emillaine](https://github.com/emillaine) for reporting the issue, [@ciampo](https://github.com/ciampo) for proposing the pointer behavior, and [@donaldpipowitch](https://github.com/donaldpipowitch) for providing the iframe click reproduction.

### Other updates

- Added the `ComboboxRenderer` component for virtualizing Combobox items.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) inline autocomplete to preserve a user-adjusted caret when asynchronously rendered results update.
- Fixed [`ComboboxList`](https://ariakit.com/reference/combobox-list) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) so they use the closest [`ComboboxHeading`](https://ariakit.com/reference/combobox-heading), [`ComboboxSelectLabel`](https://ariakit.com/reference/combobox-select-label), or [`ComboboxLabel`](https://ariakit.com/reference/combobox-label) as their accessible name unless they are explicitly named. Thanks to [@georgekaran](https://github.com/georgekaran).
- Fixed [`ComboboxList`](https://ariakit.com/reference/combobox-list) to render with `tabIndex={-1}` and move focus back to the combobox control when the list receives focus, preventing unintended Tab stops and focus loops.
- Fixed clicking the empty space of a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) moving focus into the popover and leaving arrow keys unable to move through the items.
- Fixed a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with [`modal`](https://ariakit.com/reference/combobox-popover#modal) enabled not closing when pressing Escape while it renders a [`ComboboxInput`](https://ariakit.com/reference/combobox-input) or [`Combobox`](https://ariakit.com/reference/combobox) element inside it.
- Fixed [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) to honor consumer-provided [`getPersistentElements`](https://ariakit.com/reference/dialog#getpersistentelements) callbacks, so interacting with the returned elements no longer dismisses a non-modal popover. Thanks to [@georgekaran](https://github.com/georgekaran).
- Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item), and components based on it such as [`ComboboxItem`](https://ariakit.com/reference/combobox-item) and [`SelectItem`](https://ariakit.com/reference/select-item), briefly rendering as tabbable while a composite widget with [`virtualFocus`](https://ariakit.com/reference/composite-provider#virtualfocus) enabled mounts.
- Fixed disabled [`Select`](https://ariakit.com/reference/select) and [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) controls so their values are omitted from form submission when [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled) is used or the visible control is rendered with an element that doesn't support the native `disabled` attribute. Thanks to [@georgekaran](https://github.com/georgekaran).
- Fixed [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure) so it no longer overrides a separate [`PopoverAnchor`](https://ariakit.com/reference/popover-anchor) as the popover positioning anchor. Thanks to [@bengry](https://github.com/bengry).
- Updated dependencies: `@ariakit/components@0.1.9`

## 0.3.4

This version adds explicit scroll element control for collection renderers, custom typeahead labels for composite items, and selected-state rendering for select items. It also improves disabled radio groups, hidden popover performance, nested <kbd>Esc</kbd> handling, dialogs across portals and shadow roots, multi-select combobox form values, typeahead with unmounted options, and composite virtual focus.

### Custom typeahead text for composite items

The new [`typeaheadText`](https://ariakit.com/reference/composite-item#typeaheadtext) prop lets [`CompositeItem`](https://ariakit.com/reference/composite-item) use an explicit label for typeahead matching when its rendered content starts with an emoji or other decoration.

```tsx
<SelectItem typeaheadText="Canada" value="Canada">
  <span aria-hidden>🇨🇦</span> Canada
</SelectItem>
```

Set [`typeaheadText`](https://ariakit.com/reference/composite-item#typeaheadtext) to an empty string to exclude an item from typeahead matching. The prop is also available on these components exported by `@ariakit/react` and built on [`CompositeItem`](https://ariakit.com/reference/composite-item): [`ComboboxItem`](https://ariakit.com/reference/combobox-item), [`FormRadio`](https://ariakit.com/reference/form-radio), [`MenuItem`](https://ariakit.com/reference/menu-item), [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox), [`MenuItemRadio`](https://ariakit.com/reference/menu-item-radio), [`Radio`](https://ariakit.com/reference/radio), [`SelectItem`](https://ariakit.com/reference/select-item), [`Tab`](https://ariakit.com/reference/tab), [`ToolbarContainer`](https://ariakit.com/reference/toolbar-container), [`ToolbarInput`](https://ariakit.com/reference/toolbar-input), and [`ToolbarItem`](https://ariakit.com/reference/toolbar-item).

Thanks to [@Dremora](https://github.com/Dremora) for reporting the issue and providing the reproduction, and [@georgekaran](https://github.com/georgekaran) for the investigation and implementation work that informed this solution.

### Skip position updates on hidden popovers

Popovers that stay mounted while closed, such as [`Popover`](https://ariakit.com/reference/popover), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), no longer set up position auto-updates while hidden, unless a custom [`updatePosition`](https://ariakit.com/reference/popover#updateposition) callback is provided. Closed popovers no longer keep standing scroll and resize listeners and observers around, and hiding a popover skips a full positioning setup and teardown cycle. This reduces aggregate CPU and rendering work when rapidly showing and hiding popovers, such as when quickly moving across toolbar items with tooltips.

Thanks to [@aledecicco](https://github.com/aledecicco) for reporting the issue.

### `RadioGroup` disables descendant radios

The [`RadioGroup`](https://ariakit.com/reference/radio-group) `disabled` prop now marks the group as disabled and disables descendant [`Radio`](https://ariakit.com/reference/radio) components, including radios rendered as custom elements.

```tsx
<RadioGroup disabled>
  <Radio value="Apple" />
  <Radio value="Orange" />
</RadioGroup>
```

Thanks to [@kripod](https://github.com/kripod) for reporting the issue.

### New `SelectItemSelected` component

The new [`SelectItemSelected`](https://ariakit.com/reference/select-item-selected) value component exposes whether the closest [`SelectItem`](https://ariakit.com/reference/select-item) is selected through a required function child.

```tsx
<SelectItem value="Apple">
  <SelectItemSelected>
    {(selected) => (selected ? <CheckIcon /> : null)}
  </SelectItemSelected>
  Apple
</SelectItem>
```

Thanks to [@jonrimmer](https://github.com/jonrimmer) for proposing the feature, and [@georgekaran](https://github.com/georgekaran) for the investigation and implementation work that informed this solution.

### Explicit scroll elements for collection renderers

Collection renderers, including `CompositeRenderer` and `SelectRenderer`, now accept a `scrollElement` prop. It accepts an element, a React ref, a resolver function, or `null` to disable viewport-driven rendering.

Use this prop when the scrolling ancestor cannot be detected automatically, such as when an `overflow: auto` element does not overflow until asynchronous items are loaded:

```tsx
const scrollElementRef = useRef<HTMLDivElement>(null);

<div ref={scrollElementRef} className="scroller">
  <SelectRenderer scrollElement={scrollElementRef} items={items}>
    {(item) => <SelectItem key={item.id} {...item} />}
  </SelectRenderer>
</div>;
```

Nested renderers using the same store inherit an explicitly provided scroll element unless they provide their own. If neither a renderer nor a same-store ancestor provides a value, the renderer detects its closest scrolling ancestor.

Thanks to [@ItaiYosephi](https://github.com/ItaiYosephi) for reporting the issue, providing the video and StackBlitz reproduction, and proposing an explicit scroller prop.

### Handling <kbd>Esc</kbd> in nested widgets

The [`Dialog`](https://ariakit.com/reference/dialog) component and components that inherit its default <kbd>Esc</kbd> handling, including [`Popover`](https://ariakit.com/reference/popover), [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), and [`SelectPopover`](https://ariakit.com/reference/select-popover), now let descendants call `event.stopPropagation()` on <kbd>Esc</kbd> without hiding the enclosing component. This allows a nested widget to dismiss itself first.

```tsx
<Dialog>
  <input
    onKeyDown={(event) => {
      if (event.key !== "Escape") return;
      if (!suggestionsOpen) return;
      event.stopPropagation();
      closeSuggestions();
    }}
  />
</Dialog>
```

When the component handles an <kbd>Esc</kbd> event from its React subtree, it also stops the event at its boundary. This keeps an enclosing third-party React dialog with a bubble handler open while the Ariakit component closes.

When it handles <kbd>Esc</kbd> through the document fallback, such as when focus is on its disclosure, it stops the event at `document` before it reaches `window` bubble listeners.

An ancestor capture handler that stops <kbd>Esc</kbd> before it reaches the component owns the event. If [`hideOnEscape`](https://ariakit.com/reference/dialog#hideonescape) runs before such a handler, it can call `event.stopPropagation()` to keep the event from reaching it.

Thanks to [@boaz-wiz](https://github.com/boaz-wiz) for reporting the issue.

### Other updates

- Fixed multi-selectable [`Combobox`](https://ariakit.com/reference/combobox) components to submit selected values to forms when a `name` is provided. Thanks to [@cloud-walker](https://github.com/cloud-walker) and [@georgekaran](https://github.com/georgekaran).
- Fixed [`Composite`](https://ariakit.com/reference/composite) and derived widgets such as [`SelectList`](https://ariakit.com/reference/select-list) to clear stale focus-visible state and warn in development when virtual focus is used with a non-focusable composite element. Thanks to [@ItaiYosephi](https://github.com/ItaiYosephi).
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) and components built on it, such as [`Popover`](https://ariakit.com/reference/popover) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), so interacting with elements returned by [`getPersistentElements`](https://ariakit.com/reference/dialog#getpersistentelements) across open shadow roots no longer closes the component before it receives focus.
- Fixed sibling modal [`Dialog`](https://ariakit.com/reference/dialog) components and modal components built on them, such as [`Popover`](https://ariakit.com/reference/popover) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), rendered in their default portals so opening them in the same render no longer made each other inert. Thanks to [@yishayhaz](https://github.com/yishayhaz) and [@gonzoblasco](https://github.com/gonzoblasco).
- Fixed collection store [`item`](https://ariakit.com/reference/use-collection-store#item) lookups to resolve controlled items added after store creation when no live item is registered. This allows [`Select`](https://ariakit.com/reference/select) typeahead to update its value while options are unmounted. Thanks to [@georgekaran](https://github.com/georgekaran).
- Updated dependencies: `@ariakit/components@0.1.8`, `@ariakit/utils@0.1.5`, `@ariakit/react-store@0.1.8`, `@ariakit/react-utils@0.2.3`, `@ariakit/store@0.1.7`

## 0.3.3

- Fixed published packages omitting their build output. Thanks to [@shahednasser](https://github.com/shahednasser).
- Updated dependencies: `@ariakit/components@0.1.7`, `@ariakit/react-store@0.1.7`, `@ariakit/react-utils@0.2.2`, `@ariakit/store@0.1.6`

## 0.3.2

This version adds React Compiler-compatible form hooks and side-specific popover overflow padding, improves store and component performance, and refines modal scroll locking and native button markup. It also includes fixes for Korean IME focus, controlled `NaN` values, and focus-visible styling.

### Modal scroll locks use `scrollbar-gutter`

The [`Dialog`](https://ariakit.com/reference/dialog) component now locks page scroll in supporting browsers by setting `scrollbar-gutter: stable` and hiding overflow on the `html` element when [`preventBodyScroll`](https://ariakit.com/reference/dialog#preventbodyscroll) is enabled. This applies to [`modal`](https://ariakit.com/reference/dialog#modal) dialogs by default and to components built on [`Dialog`](https://ariakit.com/reference/dialog), including [`Popover`](https://ariakit.com/reference/popover), [`Hovercard`](https://ariakit.com/reference/hovercard), [`Tooltip`](https://ariakit.com/reference/tooltip), [`Menu`](https://ariakit.com/reference/menu), [`SelectPopover`](https://ariakit.com/reference/select-popover), and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover).

Pages that already set `scrollbar-gutter: stable` or `overflow-y: scroll` on `html` no longer shift when a modal opens, and Ariakit restores inline `html` overflow styles when it closes.

Fixed headers no longer need `--scrollbar-width` in browsers that support `scrollbar-gutter`:

```css
.header {
  position: fixed;
  padding-inline-end: 16px;
}
```

The `--scrollbar-width` CSS variable is now only defined in the fallback path for browsers without `scrollbar-gutter` support. If you still target those browsers, keep a length fallback when using the variable inside `calc()`:

```css
.header {
  padding-inline-end: calc(16px + var(--scrollbar-width, 0px));
}
```

Thanks to [@mirka](https://github.com/mirka) for reporting the issue, and [@benrodrs](https://github.com/benrodrs) for documenting a workaround that informed this solution.

### Added `useFormValue`, `useFormValidate`, and `useFormSubmit`

The new [`useFormValue`](https://ariakit.com/reference/use-form-value), [`useFormValidate`](https://ariakit.com/reference/use-form-validate), and [`useFormSubmit`](https://ariakit.com/reference/use-form-submit) hooks replace the matching [`useFormStore`](https://ariakit.com/reference/use-form-store) methods with top-level hook calls that are compatible with the React Compiler:

```tsx
const value = useFormValue(form, form.names.email);

useFormSubmit(form, async (state) => {
  // ...
});
```

### Keyed object store subscriptions

The `useStoreStateObject` hook now accepts selector dependency keys, so selectors skip unrelated store updates while receiving the complete store state at runtime. The key list must include every store key a selector reads, or its result may stay stale.

```ts
const values = useStoreStateObject(store, ["value"], {
  value: "value",
  valueLength: (state) => state.value.length,
});
```

### Keyed store subscriptions

The [`useStoreState`](https://ariakit.com/reference/use-store-state) hook now accepts selector dependency keys, so selectors skip unrelated store updates while receiving the complete store state at runtime. The key list must include every store key a selector reads, or its result may stay stale.

```ts
const isEmpty = useStoreState(store, ["value"], (state) => !state.value);
```

React components now use keyed selector subscriptions internally.

### Added support for side-specific `overflowPadding`

The [`overflowPadding`](https://ariakit.com/reference/popover#overflowpadding) prop now accepts a number or an object with independent `top`, `right`, `bottom`, and `left` values. This applies to [`Popover`](https://ariakit.com/reference/popover) and components built on it, including [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover), [`SelectPopover`](https://ariakit.com/reference/select-popover), `CompositeOverflow`, [`Hovercard`](https://ariakit.com/reference/hovercard), [`Menu`](https://ariakit.com/reference/menu), and [`Tooltip`](https://ariakit.com/reference/tooltip):

```tsx
<ComboboxPopover overflowPadding={{ top: 24, right: 32, left: 16 }} />
```

When [`overflowPadding`](https://ariakit.com/reference/popover#overflowpadding) is an object, the [`--popover-overflow-padding`](https://ariakit.com/guide/styling#--popover-overflow-padding) CSS variable uses the larger of the horizontal `left` and `right` values, treating omitted sides as `0`.

Thanks to [@mririgoyen](https://github.com/mririgoyen) for reporting the issue, and [@georgekaran](https://github.com/georgekaran) for providing the approach that informed this solution.

### Native button markup includes the final type

Default native [`Button`](https://ariakit.com/reference/button) and [`Command`](https://ariakit.com/reference/command) components now include `type="button"` in their initial markup. Refs and server-rendered markup observe the final type without waiting for post-mount reconciliation, keeping hydration consistent.

This also applies to [`ComboboxCancel`](https://ariakit.com/reference/combobox-cancel), [`ComboboxDisclosure`](https://ariakit.com/reference/combobox-disclosure), [`CompositeItem`](https://ariakit.com/reference/composite-item), `CompositeOverflowDisclosure`, [`DialogDisclosure`](https://ariakit.com/reference/dialog-disclosure), [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss), [`Disclosure`](https://ariakit.com/reference/disclosure), [`FormPush`](https://ariakit.com/reference/form-push), [`FormRemove`](https://ariakit.com/reference/form-remove), [`HovercardDisclosure`](https://ariakit.com/reference/hovercard-disclosure), [`HovercardDismiss`](https://ariakit.com/reference/hovercard-dismiss), [`MenuButton`](https://ariakit.com/reference/menu-button), [`MenuDismiss`](https://ariakit.com/reference/menu-dismiss), [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure), [`PopoverDismiss`](https://ariakit.com/reference/popover-dismiss), [`Select`](https://ariakit.com/reference/select), [`SelectDismiss`](https://ariakit.com/reference/select-dismiss), [`Tab`](https://ariakit.com/reference/tab), and [`ToolbarItem`](https://ariakit.com/reference/toolbar-item) when they render their default native button.

### Other updates

- Improved React component mount performance by 12–21% in browser benchmarks.
- Reduced React store subscription overhead by skipping listeners when setter callbacks are absent and reading four related [`DisclosureContent`](https://ariakit.com/reference/disclosure-content) state values through one subscription, including in [`TabPanel`](https://ariakit.com/reference/tab-panel) and [`Dialog`](https://ariakit.com/reference/dialog) components.
- Improved store performance across targeted benchmarks, reaching up to 49× the previous throughput.
- Deprecated the [`useValue`](https://ariakit.com/reference/use-form-store#usevalue), [`useValidate`](https://ariakit.com/reference/use-form-store#usevalidate), and [`useSubmit`](https://ariakit.com/reference/use-form-store#usesubmit) methods of [`useFormStore`](https://ariakit.com/reference/use-form-store) in favor of the new top-level form hooks.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) moving focus between Korean IME composition steps. Thanks to [@flex-kwoncheol](https://github.com/flex-kwoncheol).
- Fixed controlled `NaN` values from unnecessarily firing setter callbacks in React stores, including [`useCheckboxStore`](https://ariakit.com/reference/use-checkbox-store) and [`useRadioStore`](https://ariakit.com/reference/use-radio-store).
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) and components built on it, such as [`Button`](https://ariakit.com/reference/button), to clear focus-visible styling when [`focusable`](https://ariakit.com/reference/focusable#focusable-1) becomes `false`.
- Fixed store subscriptions to respond consistently to updates made with `NaN` keys.
- Updated dependencies: `@ariakit/react-store@0.1.6`, `@ariakit/components@0.1.6`, `@ariakit/store@0.1.5`, `@ariakit/react-utils@0.2.1`

## 0.3.1

### Faster keyboard navigation on composite widgets

Moving through items with arrow keys no longer re-renders the [`Composite`](https://ariakit.com/reference/composite) component itself when using roving tabindex.

This reduces the scripting cost of each keystroke on large collections and benefits everything built on composite widgets, such as [`Menu`](https://ariakit.com/reference/menu), [`Combobox`](https://ariakit.com/reference/combobox), [`Toolbar`](https://ariakit.com/reference/toolbar), and [`Tab`](https://ariakit.com/reference/tab).

### Fixed `Command` stuck pressed state when losing focus mid-press

When rendering a non-native element (such as `render={<div />}`), the [`Command`](https://ariakit.com/reference/command) component — and components built on it, such as [`Button`](https://ariakit.com/reference/button), [`Checkbox`](https://ariakit.com/reference/checkbox), [`CompositeItem`](https://ariakit.com/reference/composite-item), and their derivatives — now clears its pressed state (`data-active`) when the element loses focus while <kbd>Space</kbd> is held, mirroring how native buttons cancel the Space activation when they lose focus before the keyup.

Additionally, a Space keyup bubbling up from a focused child no longer dispatches a synthetic click on the element, and calling `event.preventDefault()` in a custom `onKeyUp` handler no longer leaves the element stuck looking pressed.

### `PopoverArrow` box-shadow ring detection

Fixed [`PopoverArrow`](https://ariakit.com/reference/popover-arrow), including components built on it such as [`TooltipArrow`](https://ariakit.com/reference/tooltip-arrow), [`MenuArrow`](https://ariakit.com/reference/menu-arrow), and [`HovercardArrow`](https://ariakit.com/reference/hovercard-arrow), to draw the popover's box-shadow ring for any positive ring width. Previously, widths whose text contained the digit 0, such as `10px` or `0.5px` from the Tailwind `ring-[10px]` and `ring-[0.5px]` utilities, were not detected, and the arrow rendered with no stroke at all.

The arrow stroke now also matches the ring color instead of the popover's inherited text color, so the arrow blends into the outline. This includes `inset` rings and rings without an explicit color, which default to `currentColor` following CSS.

### Radio `onChange` event on arrow-key selection

Selecting a native [`Radio`](https://ariakit.com/reference/radio) or [`FormRadio`](https://ariakit.com/reference/form-radio) with arrow keys now delivers a real `change` event with `event.target.checked` already set to `true`, matching pointer and Space selection. Previously, the handler received the focus event while `checked` was still `false`, which silently broke handlers gated on `event.target.checked`.

Since arrow-key selection now replays the browser's native activation, `onClick` handlers also fire when a native radio is selected with arrow keys, matching native radio group behavior.

### Other updates

- Improved the performance of the composite store's [`next`](https://ariakit.com/reference/use-composite-store#next), [`previous`](https://ariakit.com/reference/use-composite-store#previous), [`up`](https://ariakit.com/reference/use-composite-store#up), and [`down`](https://ariakit.com/reference/use-composite-store#down) functions, which now scan the rendered items without copying arrays in the most common cases.
- Fixed [`ComboboxItemValue`](https://ariakit.com/reference/combobox-item-value) highlighting the wrong characters for item values whose Unicode normalization changes the string length, such as Hangul, kana with dakuten, and decomposed (NFD) strings. Matching remains diacritic-insensitive, and the `data-user-value` spans now cover exactly the matched characters without detaching combining marks from their base letters.
- Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item) and components built on it, such as [`Tab`](https://ariakit.com/reference/tab) and [`SelectItem`](https://ariakit.com/reference/select-item), crashing the app with a "Maximum update depth exceeded" error when a `NaN` value was passed to the `aria-posinset` or `aria-setsize` props. The `useStoreStateObject` hook now compares snapshot values with `Object.is`, so the fix also covers any direct consumer of that hook.
- Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item) crashing with `Cannot access 'rowId' before initialization` when rendered inside a [`CompositeRow`](https://ariakit.com/reference/composite-row) — or a derived row component such as [`SelectRow`](https://ariakit.com/reference/select-row) or [`ComboboxRow`](https://ariakit.com/reference/combobox-row) — that receives the `aria-posinset` prop.
- Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item) and components based on it, such as [`SelectItem`](https://ariakit.com/reference/select-item) and [`ComboboxItem`](https://ariakit.com/reference/combobox-item), leaving DOM focus stuck on the item with virtual focus enabled when the item received focus before the composite element was available, instead of redirecting focus to the composite element.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) and components built on it such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu) hiding on close before the [`backdrop`](https://ariakit.com/reference/dialog#backdrop) element's exit transition ends: the backdrop's fade-out was skipped entirely when only the backdrop was animated, and cut short when its transition was longer than the panel's.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog), including components built on it such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), so focusing, clicking, or right-clicking elements returned by [`getPersistentElements`](https://ariakit.com/reference/dialog#getpersistentelements) no longer closes the dialog before it has received focus, such as when it's rendered with [`autoFocusOnShow`](https://ariakit.com/reference/dialog#autofocusonshow) set to `false`.
- Fixed [`PopoverArrow`](https://ariakit.com/reference/popover-arrow) — including arrows built on it such as [`MenuArrow`](https://ariakit.com/reference/menu-arrow) and [`TooltipArrow`](https://ariakit.com/reference/tooltip-arrow) — detaching from the anchor in RTL contexts when the popover flips or otherwise changes placement while open.
- Fixed [`Portal`](https://ariakit.com/reference/portal), including components built on it such as [`Tooltip`](https://ariakit.com/reference/tooltip) and [`Popover`](https://ariakit.com/reference/popover), to avoid leaking duplicate portal containers in React development StrictMode.
- Fixed [`Portal`](https://ariakit.com/reference/portal), including components built on it such as [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover), destroying and recreating the portal node when the [`portalRef`](https://ariakit.com/reference/portal#portalref) prop changes identity, such as when passing an inline callback. The ref now re-fires against the same portal node, so the portal content is no longer remounted on parent re-renders.
- Fixed the [`focusOnMove`](https://ariakit.com/reference/composite#focusonmove) prop being ignored on [`SelectList`](https://ariakit.com/reference/select-list) and components built on it such as [`SelectPopover`](https://ariakit.com/reference/select-popover).
- Fixed arrow keys on a closed [`Select`](https://ariakit.com/reference/select) freezing the page when multiple [`SelectItem`](https://ariakit.com/reference/select-item) components without a [`value`](https://ariakit.com/reference/select-item#value) prop follow the active item, and moving to an item without a [`value`](https://ariakit.com/reference/select-item#value) when exactly one follows it. Items without a [`value`](https://ariakit.com/reference/select-item#value) are now skipped correctly, including when [`focusLoop`](https://ariakit.com/reference/select-provider#focusloop) wraps around the list.
- Fixed [`TabPanel`](https://ariakit.com/reference/tab-panel) not updating its own `tabindex` when a single panel is reused with a dynamic [`tabId`](https://ariakit.com/reference/tab-panel#tabid) pointing to the selected tab. The tabbable-children check now re-runs when the [`tabId`](https://ariakit.com/reference/tab-panel#tabid) changes, so the panel joins the tab sequence when the newly selected tab's content has no tabbable elements and leaves it when the content has one.
- Fixed [`Tab`](https://ariakit.com/reference/tab) not becoming the active item on the first [`setSelectedId`](https://ariakit.com/reference/use-tab-store#setselectedid-1) call after a [`SelectPopover`](https://ariakit.com/reference/select-popover) or [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) containing the tabs opens or toggles.
- Fixed [`ToolbarContainer`](https://ariakit.com/reference/toolbar-container) so composing Enter keydowns in nested text fields don't cancel IME commits or move focus back to the container.
- Updated dependencies: `@ariakit/components@0.1.5`, `@ariakit/react-store@0.1.5`

## 0.3.0

This version removes an internal dialog tree helper that was exposed through a deep import path, and improves form handling and composite separator behavior in React components.

Please review the brief notes following the **BREAKING** labels on each update to determine if any changes are needed in your code.

### Removed `disableTreeOutside` from `dialog/utils/disable-tree`

**BREAKING** if you import `disableTreeOutside` from `@ariakit/react-components/dialog/utils/disable-tree`.

The helper was intended for internal dialog tree management and is no longer used now that modal [`Dialog`](https://ariakit.com/reference/dialog) components mark and disable outside elements in a single tree walk.

Before:

```ts
import { disableTreeOutside } from "@ariakit/react-components/dialog/utils/disable-tree";
```

After:

```ts
// No public replacement import is available.
```

### Composite separators honor explicit orientation

Fixed [`CompositeSeparator`](https://ariakit.com/reference/composite-separator) to honor an explicit `orientation` prop instead of always using the composite store-derived default. This also fixes components built on it, including [`ToolbarSeparator`](https://ariakit.com/reference/toolbar-separator), [`MenuSeparator`](https://ariakit.com/reference/menu-separator), [`SelectSeparator`](https://ariakit.com/reference/select-separator), and [`ComboboxSeparator`](https://ariakit.com/reference/combobox-separator).

### `form.names.*` paths no longer crash on symbol access

Fixed [`useFormStore`](https://ariakit.com/reference/use-form-store) [`names`](https://ariakit.com/reference/use-form-store#names) values throwing `Cannot convert a Symbol value to a string` when an absent symbol key was read from them. This happened whenever something probed a symbol on a raw name — most notably when React reads `Symbol.iterator` to reconcile a name rendered as a React child, but also `Object.prototype.toString.call(name)` and `Array.from(name)`.

Absent symbol keys now resolve to `undefined`, matching plain-object semantics, so those probes degrade gracefully. The documented string coercion keeps working, so coerce a name before rendering or inspecting it outside Ariakit props:

```tsx
<p>This field submits as {`${form.names.email}`}.</p>
```

### Form submission no longer stalls while the tab is hidden

[`useFormStore`](https://ariakit.com/reference/use-form-store)'s [`submit`](https://ariakit.com/reference/use-form-store#submit) and [`validate`](https://ariakit.com/reference/use-form-store#validate) no longer stall while the document is hidden — for example, when auto-saving a draft on `visibilitychange`.

They previously awaited a `requestAnimationFrame`, which browsers pause in background tabs, so the submission only completed once the tab was brought back to the foreground.

### Other updates

- Added `getVisuallyHiddenStyle` to `@ariakit/react-components/visually-hidden/visually-hidden` for reusing the same styles as [`VisuallyHidden`](https://ariakit.com/reference/visually-hidden).
- Fixed `CollectionRenderer`, `CompositeRenderer`, and `SelectRenderer` to position measured virtualized items correctly when `gap` is combined with `paddingStart` or `padding`.
- Fixed [`ComboboxDisclosure`](https://ariakit.com/reference/combobox-disclosure) to honor `event.preventDefault()` in `onMouseDown` before moving focus to the [`Combobox`](https://ariakit.com/reference/combobox) input.
- Fixed [`ComboboxItem`](https://ariakit.com/reference/combobox-item) so non-paste Ctrl/Cmd character shortcuts preserve focus and the combobox value when virtual focus is disabled, while paste shortcuts still route to the input.
- Fixed [`ComboboxItemValue`](https://ariakit.com/reference/combobox-item-value) so overlapping user input matches are rendered without duplicated text.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) inline autocomplete so decomposed Unicode input no longer produces misspelled completion values.
- Fixed [`Composite`](https://ariakit.com/reference/composite) keyboard paging and [`Combobox`](https://ariakit.com/reference/combobox) scroll behavior for elements rendered inside a same-origin iframe.
- Fixed offscreen [`CompositeItem`](https://ariakit.com/reference/composite-item) placeholders to omit internal option props from the DOM while relying on `aria-disabled` instead of the native `disabled` attribute.
- Fixed [`Composite`](https://ariakit.com/reference/composite) base-element arrow key navigation in RTL composites, including components built on it such as [`Toolbar`](https://ariakit.com/reference/toolbar) and [`TabList`](https://ariakit.com/reference/tab-list).
- Improved [`FormControl`](https://ariakit.com/reference/form-control) and components built on it, such as [`FormInput`](https://ariakit.com/reference/form-input), [`FormCheckbox`](https://ariakit.com/reference/form-checkbox), and [`FormRadio`](https://ariakit.com/reference/form-radio), to avoid redundant form store subscriptions and item lookups while fields update.
- Fixed [`Form`](https://ariakit.com/reference/form) stealing focus into an invalid field when its items changed after a successful submission with [`resetOnSubmit`](https://ariakit.com/reference/form#resetonsubmit) set to `false`, so [`autoFocusOnSubmit`](https://ariakit.com/reference/form#autofocusonsubmit) again focuses the first invalid field only as a result of a failed submission.
- Fixed [`FormPush`](https://ariakit.com/reference/form-push) to focus the newly added field when pushing into arrays with existing values or arrays that start empty.
- Fixed [`useFormStore`](https://ariakit.com/reference/use-form-store) to ignore `__proto__` and `constructor` path segments in field names, preventing form state objects from being corrupted through prototype replacement.
- Fixed [`Form`](https://ariakit.com/reference/form) to focus the first invalid field in document order when invalid fields mount out of registration order.
- Added `@ariakit/react-components/form/utils` with form array field name helpers.
- Fixed nested [`Hovercard`](https://ariakit.com/reference/hovercard) components so pressing Escape closes the topmost card even when focus is on another element. This also applies to components built on [`Dialog`](https://ariakit.com/reference/dialog).
- Fixed [`Hovercard`](https://ariakit.com/reference/hovercard) so it stays open when hovering content rendered inside an open shadow root. This also applies to components built on it, such as [`Tooltip`](https://ariakit.com/reference/tooltip) and [`Menu`](https://ariakit.com/reference/menu).
- Fixed text field detection for elements rendered inside same-origin iframes. This fixes [`Composite`](https://ariakit.com/reference/composite) keyboard navigation for iframe text fields, including components built on it such as [`Toolbar`](https://ariakit.com/reference/toolbar), and prevents [`Command`](https://ariakit.com/reference/command) and [`Combobox`](https://ariakit.com/reference/combobox) from treating iframe text fields as non-text fields.
- Improved public JSDoc comments for component and store options.
- Reduced extra [`Menu`](https://ariakit.com/reference/menu) renders when menu items re-register without changing the initial focus target.
- Fixed [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) to initialize boolean fields from [`defaultChecked`](https://ariakit.com/reference/menu-item-checkbox#defaultchecked) and controlled [`checked`](https://ariakit.com/reference/menu-item-checkbox#checked) props when the menu store has no default value.
- Fixed menubar and menu bar stores to reflect navigation updates immediately before initialization.
- Fixed a portaled [`Popover`](https://ariakit.com/reference/popover) or [`Dialog`](https://ariakit.com/reference/dialog) not receiving focus when reopened while a non-focusable element (such as a `display: none` file input) comes before the first focusable element in its content. This also fixes [`FormLabel`](https://ariakit.com/reference/form-label) focusing such a hidden element instead of the visible control.
- Fixed [`RadioGroup`](https://ariakit.com/reference/radio-group) so tabbing back into a group focuses the checked [`Radio`](https://ariakit.com/reference/radio) after another unchecked [`Radio`](https://ariakit.com/reference/radio) has received focus.
- Fixed React package sourcemaps so generated mappings account for the `"use client"` directive.
- Fixed [`SelectPopover`](https://ariakit.com/reference/select-popover) typeahead to skip disabled offscreen [`SelectItem`](https://ariakit.com/reference/select-item) placeholders.
- Fixed virtualized `CompositeRenderer` and `SelectRenderer` to report correct `aria-setsize` and `aria-posinset` values when grouped items are followed by standalone items.
- Fixed `TagInput` so IME composition text is not split into tags before the user commits the composed value.
- Fixed `TagInput` string delimiters with regex metacharacters so they're matched literally and don't freeze, throw, or fail to split tags.
- Fixed `TagListLabel` types so unsupported composite and focusable options are no longer accepted.
- Fixed standalone `TagRemove` buttons so they are no longer hidden from assistive technologies. The built-in remove icon is now limited to tag chips, so standalone usage should provide its own visible content or rendered icon.
- Fixed [`ToolbarContainer`](https://ariakit.com/reference/toolbar-container) so pressing <kbd>Backspace</kbd> or <kbd>Delete</kbd> on a focused container with an empty text field no longer steals focus from the field on the next typed character.
- Updated dependencies: `@ariakit/react-utils@0.2.0`, `@ariakit/utils@0.1.4`, `@ariakit/components@0.1.4`, `@ariakit/store@0.1.4`, `@ariakit/react-store@0.1.4`

## 0.2.0

### Removed `isValidElement` from `dialog/utils/walk-tree-outside`

**BREAKING** if you import `isValidElement` from `@ariakit/react-components/dialog/utils/walk-tree-outside`.

The helper was intended for internal dialog tree walking and has been removed from the public subpath exports to avoid confusion with React's `isValidElement`.

Before:

```ts
import { isValidElement } from "@ariakit/react-components/dialog/utils/walk-tree-outside";
```

After:

```ts
// No public replacement import is available.
```

### Improved `Dialog` performance

Opening a modal [`Dialog`](https://ariakit.com/reference/dialog) now marks and disables the elements outside the dialog in a single tree walk instead of two, tracks the dialog state with fewer store subscriptions, and finds the initial focus target without checking every tabbable element inside the dialog.

The scroll lock, the backdrop z-index synchronization, and the root-dialog bookkeeping also moved from passive effects to the layout phase, removing several forced style recalculations and layouts from the open path and applying the scroll lock before the dialog is first painted.

This also benefits components built on top of [`Dialog`](https://ariakit.com/reference/dialog), such as [`Popover`](https://ariakit.com/reference/popover), [`Menu`](https://ariakit.com/reference/menu), and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### Fixed cross-oriented nested group sizing in virtualized renderers

`CollectionRenderer`, `CompositeRenderer`, and `SelectRenderer` reserved the wrong amount of space for a nested group whose `orientation` runs perpendicular to the parent — for example, a horizontal group inside a vertical list.

The group's children were summed along their own axis (their widths) and that sum was reserved as the group's height, leaving a large empty gap after the group and inflating the scroll size. The group is now measured along the parent's axis, from the rendered element or the largest child extent, instead of being summed from the children's cross-axis extents.

### Fixed `DisclosureContent` over-waiting to unmount with mixed transitions and animations

[`DisclosureContent`](https://ariakit.com/reference/disclosure-content) (and components built on top of it, such as [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover)) could keep [`unmountOnHide`](https://ariakit.com/reference/disclosure-content#unmountonhide) content mounted longer than necessary when a transition and an animation were both applied and the longest delay and longest duration belonged to different properties.

The unmount timeout is now the longest per-property end time (`delay + duration`) across the transitions and animations, instead of the longest delay added to the longest duration, which could overestimate the real end time and keep [`unmountOnHide`](https://ariakit.com/reference/disclosure-content#unmountonhide) content mounted longer than necessary. A leftover `duration` or `delay` with no matching transition or animation (such as an `animation-duration` while `animation-name` is `none`) is also ignored now.

### Offscreen item placeholders omit internal props

Fixed offscreen [`SelectItem`](https://ariakit.com/reference/select-item) and [`ComboboxItem`](https://ariakit.com/reference/combobox-item) elements to avoid passing item and focus props to inactive placeholder DOM nodes.

Inactive offscreen placeholders rely on `aria-disabled`. Custom render elements own any native `disabled` state they need.

### Other updates

- Improved virtual collection rendering performance.
- Added an associated panel lookup to [`useTabStore`](https://ariakit.com/reference/use-tab-store), improving [`Tab`](https://ariakit.com/reference/tab) performance when resolving controlled panels.
- Improved [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) to avoid re-rendering default description tooltip anchors when the tooltip content id changes.
- Updated [`VisuallyHidden`](https://ariakit.com/reference/visually-hidden) to hide content with the modern `clip-path: inset(50%)` technique instead of the deprecated `clip` property. The same technique now applies to the other elements Ariakit hides visually, such as the [`Select`](https://ariakit.com/reference/select) value mirror and the [`Dialog`](https://ariakit.com/reference/dialog) dismiss button.
- Fixed [`CheckboxCheck`](https://ariakit.com/reference/checkbox-check) to avoid passing invalid function children to React while unchecked.
- Fixed virtualized `CompositeRenderer` and `SelectRenderer` (and the underlying `CollectionRenderer`) leaking a `ResizeObserver` and detached item nodes when `itemSize` is not set. Items that stop being rendered are now unobserved, and the observer is disconnected when the renderer unmounts.
- Fixed the [`ComboboxGroup`](https://ariakit.com/reference/combobox-group) development error message to name the correct component.
- Improved [`ComboboxItemValue`](https://ariakit.com/reference/combobox-item-value) rendering performance.
- Fixed [`Command`](https://ariakit.com/reference/command) and the components that build on it, such as [`Button`](https://ariakit.com/reference/button), staying stuck in the active (`data-active`) state when the Space key is released while the Meta key is held, or after the element becomes disabled between keydown and keyup.
- Fixed `CompositeRenderer` to keep the active item's generated ancestor rendered in virtualized composite widgets.
- Fixed [`CompositeTypeahead`](https://ariakit.com/reference/composite-typeahead) so typeahead text from one composite no longer affects another composite rendered on the same page.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) cleanup so stale nested dialog effects no longer restore page accessibility state while a newer effect is active.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) to reset outside-interaction focus tracking when reused dialogs reopen.
- Fixed [`FormPush`](https://ariakit.com/reference/form-push) and [`FormRemove`](https://ariakit.com/reference/form-remove) incorrectly matching sibling array fields whose names share a prefix (for example `tags` and `tags2`) and throwing when a field name contained regular expression special characters.
- Fixed [`useFormStore`](https://ariakit.com/reference/use-form-store) nested value updates so path segments like `-1`, `Infinity`, and `NaN` are treated as object keys instead of array indexes.
- Improved [`Hovercard`](https://ariakit.com/reference/hovercard) so nested hovercards no longer reinstall document mousemove listeners when they mount or unmount.
- Fixed [`MenuItemRadio`](https://ariakit.com/reference/menu-item-radio) to avoid forwarding the `defaultChecked` prop to rendered elements.
- Fixed [`Popover`](https://ariakit.com/reference/popover) to ignore stale async positioning updates after a newer positioning effect has started.
- Fixed merged refs in React components and [`Portal`](https://ariakit.com/reference/portal) to preserve React 19 callback ref cleanup functions while still detaching refs that don't return a cleanup.
- Fixed `SelectRenderer` and `CompositeRenderer` to apply explicit `orientation` props to the rendered item layout.
- Updated dependencies: `@ariakit/utils@0.1.3`, `@ariakit/components@0.1.3`, `@ariakit/react-utils@0.1.3`, `@ariakit/store@0.1.3`, `@ariakit/react-store@0.1.3`

## 0.1.2

### Fixed `Combobox` dropping characters when the popover resizes while typing

The [`Combobox`](https://ariakit.com/reference/combobox) component with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) enabled no longer loses typed characters when the popover is resized as the user types.

This could happen with a virtualized list on mobile devices, where the keyboard's autocomplete bar repeatedly changes the available viewport height. Each resize re-rendered the list and re-applied the auto-selection, briefly moving focus away from the input and dropping keystrokes.

### Composite items keep their enclosing store

Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item) to register on the enclosing [`Composite`](https://ariakit.com/reference/composite) store when rendered as the same element as a component that sets its own composite context, such as a [`MenuButton`](https://ariakit.com/reference/menu-button) inside a [`MenuProvider`](https://ariakit.com/reference/menu-provider). This keeps the item reachable with the arrow keys in one- and two-dimensional composite widgets.

The [`CompositeItem`](https://ariakit.com/reference/composite-item) can now omit the explicit `store` prop and still register on the enclosing composite:

```tsx {5-7}
const composite = Ariakit.useCompositeStore();

<Ariakit.Composite store={composite}>
  <Ariakit.MenuProvider>
    <Ariakit.CompositeItem render={<Ariakit.MenuButton />}>
      Menu
    </Ariakit.CompositeItem>
    <Ariakit.Menu>
      <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
    </Ariakit.Menu>
  </Ariakit.MenuProvider>
</Ariakit.Composite>;
```

### Components no longer throw on events with a non-element target

Several components attach global event listeners that read `event.target`/`event.relatedTarget` and call methods like `contains()` and `hasAttribute()` on them. When third-party code dispatched an event whose target was a non-element `EventTarget` (such as `window` or an `XMLHttpRequest`), those calls threw a `TypeError`.

This affected [`Dialog`](https://ariakit.com/reference/dialog) (its interact-outside and Escape-to-close listeners), [`HovercardDisclosure`](https://ariakit.com/reference/hovercard-disclosure) (its focusout listener), and the shared `isFocusEventOutside` and `isPortalEvent` helpers used by [`Focusable`](https://ariakit.com/reference/focusable), [`Combobox`](https://ariakit.com/reference/combobox), [`Composite`](https://ariakit.com/reference/composite), and [`Portal`](https://ariakit.com/reference/portal).

### Updated `PopoverArrow` to use computed colors directly

[`PopoverArrow`](https://ariakit.com/reference/popover-arrow) and its siblings ([`MenuArrow`](https://ariakit.com/reference/menu-arrow), [`TooltipArrow`](https://ariakit.com/reference/tooltip-arrow), [`HovercardArrow`](https://ariakit.com/reference/hovercard-arrow)) now set `fill` and `stroke` directly from the popover content's computed `background-color` and `border-color`, removing the previous `var(--ak-layer, …)` and `var(--ak-edge, …)` wrappers. Style the arrow with CSS if you need custom theming.

### Other updates

- Fixed [`Button`](https://ariakit.com/reference/button) to preserve React form pending state when submitted with the keyboard.
- Fixed the offscreen [`CollectionItem`](https://ariakit.com/reference/collection-item) invariant message for missing `offscreenRoot` props.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) to preserve closing animations when using [`unmountOnHide`](https://ariakit.com/reference/dialog#unmountonhide) with the controlled [`open`](https://ariakit.com/reference/dialog#open) and [`onClose`](https://ariakit.com/reference/dialog#onclose) props and no explicit store.
- Documented that [`removeValue`](https://ariakit.com/reference/use-form-store#removevalue) preserves array length by replacing removed items with `null`.
- Fixed runtime `process.env.NODE_ENV` checks in published package output, including test-only behavior and development warnings.
- Fixed rendering many [`Menu`](https://ariakit.com/reference/menu) components on the same page potentially causing a "Maximum update depth exceeded" error. [`MenuItem`](https://ariakit.com/reference/menu-item) elements now register only while the menu is visible, instead of registering on mount even while it's hidden.
- Fixed [`Tab`](https://ariakit.com/reference/tab) to move focus to the selected tab after a controlled [`selectedId`](https://ariakit.com/reference/tab-provider#selectedid) update while a tab has DOM focus.
- Fixed [`TooltipProvider`](https://ariakit.com/reference/tooltip-provider) to avoid a re-entrant loop when multiple tooltips are forced open at the same time.
- Updated dependencies: `@ariakit/store@0.1.2`, `@ariakit/utils@0.1.2`, `@ariakit/components@0.1.2`, `@ariakit/react-store@0.1.2`, `@ariakit/react-utils@0.1.2`

## 0.1.1

- Release artifacts now include npm trusted publishing provenance.
- Updated dependencies: `@ariakit/utils@0.1.1`, `@ariakit/store@0.1.1`, `@ariakit/components@0.1.1`, `@ariakit/react-utils@0.1.1`, `@ariakit/react-store@0.1.1`

## 0.1.0

### Added component packages

The internal component packages are now available under these names:

- `@ariakit/components`
- `@ariakit/react-components`
- `@ariakit/solid-components`

### Other updates

- Fixed [`Menu`](https://ariakit.com/reference/menu) to respect the [`autoFocusOnShow`](https://ariakit.com/reference/menu#autofocusonshow) prop when set to `false` or when a callback returns `false`, while still allowing arrow keys to move focus into an already-open menu.
- Updated dependencies: `@ariakit/components@0.1.0`, `@ariakit/utils@0.1.0`, `@ariakit/store@0.1.0`, `@ariakit/react-utils@0.1.0`, `@ariakit/react-store@0.1.0`

## 0.0.0

Initial release.
