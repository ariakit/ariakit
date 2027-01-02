# @ariakit/react

## 0.4.47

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
- Updated dependencies: `@ariakit/react-components@0.8.2`

## 0.4.46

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
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with inline autocompletion keeping the previous text when the [`value`](https://ariakit.com/reference/combobox-item#value) of the active [`ComboboxItem`](https://ariakit.com/reference/combobox-item) changes.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) sometimes moving back to the first item, or losing the active item, when the items change during the first arrow key press after typing. Thanks to [@aaqilmohamedkt](https://github.com/aaqilmohamedkt).
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with inline autocompletion completing a value that was just deselected when the app then changes the other selected values.
- Fixed [`Composite`](https://ariakit.com/reference/composite) with [`virtualFocus`](https://ariakit.com/reference/composite-provider#virtualfocus) sending a second `focus` event to the active item on the first key press after a click. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox).
- Fixed [`Composite`](https://ariakit.com/reference/composite) losing the active item when the `id` of that item changes. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox), [`Menu`](https://ariakit.com/reference/menu), and [`Toolbar`](https://ariakit.com/reference/toolbar). Thanks to [@mayank99](https://github.com/mayank99) and [@Pablo-aps](https://github.com/Pablo-aps).
- Fixed items staying in the tab order when they hydrate after their container, such as inside a `Suspense` boundary. In a list with virtual focus, this could keep <kbd>Tab</kbd> from leaving the list. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Select`](https://ariakit.com/reference/select), [`Tab`](https://ariakit.com/reference/tab), and [`Toolbar`](https://ariakit.com/reference/toolbar).
- Fixed [`MenuButton`](https://ariakit.com/reference/menu-button) opening the menu without moving the focus into it when keys are pressed before React 18 hydrates the page. Thanks to [@Pablo-aps](https://github.com/Pablo-aps).
- Fixed the missing or incorrect `role` of [`SelectItem`](https://ariakit.com/reference/select-item) and [`SelectRow`](https://ariakit.com/reference/select-row) elements in the HTML from the server.
- Updated dependencies: `@ariakit/react-components@0.8.1`

## 0.4.45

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
- Updated dependencies: `@ariakit/react-components@0.8.0`

## 0.4.44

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
- Updated dependencies: `@ariakit/react-components@0.7.3`

## 0.4.43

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
- Updated dependencies: `@ariakit/react-components@0.7.2`

## 0.4.42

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
- Updated dependencies: `@ariakit/react-components@0.7.1`

## 0.4.41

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
- Updated dependencies: `@ariakit/react-components@0.7.0`

## 0.4.40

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
- Updated dependencies: `@ariakit/react-components@0.6.1`

## 0.4.39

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
- Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item) and components built on it, such as [`MenuItem`](https://ariakit.com/reference/menu-item) and [`ComboboxItem`](https://ariakit.com/reference/combobox-item), to honor the innermost [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled) value during keyboard navigation.
- Fixed [`Composite`](https://ariakit.com/reference/composite) carrying out a pending [`move`](https://ariakit.com/reference/use-composite-store#move) request after [`setActiveId`](https://ariakit.com/reference/use-composite-store#setactiveid) changes the active item, including when a later update sets the active item back to the one the request asked for. This affects all components built on [`Composite`](https://ariakit.com/reference/composite), including [`Toolbar`](https://ariakit.com/reference/toolbar) and [`Menubar`](https://ariakit.com/reference/menubar).
- Fixed [`Composite`](https://ariakit.com/reference/composite) replaying an earlier [`move`](https://ariakit.com/reference/use-composite-store#move) call, taking focus and scrolling the page, when it is mounted again or when the [`composite`](https://ariakit.com/reference/composite#composite-1) prop switches back on. This also applies to all components built on it, such as [`Menu`](https://ariakit.com/reference/menu) and [`Toolbar`](https://ariakit.com/reference/toolbar).
- Fixed the element rendered by the [`backdrop`](https://ariakit.com/reference/dialog#backdrop) prop on [`Dialog`](https://ariakit.com/reference/dialog), and every component built on it such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), never receiving the `hidden` attribute while it was hidden.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog), and every component built on it such as [`Popover`](https://ariakit.com/reference/popover) and [`Menu`](https://ariakit.com/reference/menu), recreating its contents when the [`backdrop`](https://ariakit.com/reference/dialog#backdrop) prop changed between a falsy and a truthy value.
- Fixed modal [`Dialog`](https://ariakit.com/reference/dialog), and every component built on it such as [`Menu`](https://ariakit.com/reference/menu), skipping the fallback dismiss button when a popup nested inside it renders a dismiss button of its own, and not updating the fallback when a [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss) mounts or unmounts while the dialog stays open.
- Fixed [`Menu`](https://ariakit.com/reference/menu) to remove `aria-labelledby` when its disclosure is replaced by an element without an `id`.
- Fixed modal [`Menu`](https://ariakit.com/reference/menu) losing the accessible name provided by its [`MenuButton`](https://ariakit.com/reference/menu-button), and exposing a `button` among the owned elements of the element with `role="menu"`. Thanks to [@afercia](https://github.com/afercia), [@ciampo](https://github.com/ciampo), [@mxp-qk](https://github.com/mxp-qk), [@snowystinger](https://github.com/snowystinger), [@ashleyryan](https://github.com/ashleyryan), [@LFDanLu](https://github.com/LFDanLu), [@nataliadiak](https://github.com/nataliadiak), and [@dilipom13](https://github.com/dilipom13).
- Fixed [`Select`](https://ariakit.com/reference/select) and [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) losing descendant state when the `name` prop changes between empty and nonempty.
- Updated dependencies: `@ariakit/react-components@0.6.0`

## 0.4.38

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
- Updated dependencies: `@ariakit/react-components@0.5.0`

## 0.4.37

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
- Updated dependencies: `@ariakit/react-components@0.4.1`

## 0.4.36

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

- Fixed [`Combobox`](https://ariakit.com/reference/combobox) inline autocomplete to preserve a user-adjusted caret when asynchronously rendered results update.
- Fixed [`ComboboxList`](https://ariakit.com/reference/combobox-list) and [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) so they use the closest [`ComboboxHeading`](https://ariakit.com/reference/combobox-heading), [`ComboboxSelectLabel`](https://ariakit.com/reference/combobox-select-label), or [`ComboboxLabel`](https://ariakit.com/reference/combobox-label) as their accessible name unless they are explicitly named. Thanks to [@georgekaran](https://github.com/georgekaran).
- Fixed [`ComboboxList`](https://ariakit.com/reference/combobox-list) to render with `tabIndex={-1}` and move focus back to the combobox control when the list receives focus, preventing unintended Tab stops and focus loops.
- Fixed clicking the empty space of a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) moving focus into the popover and leaving arrow keys unable to move through the items.
- Fixed a [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) with [`modal`](https://ariakit.com/reference/combobox-popover#modal) enabled not closing when pressing Escape while it renders a [`ComboboxInput`](https://ariakit.com/reference/combobox-input) or [`Combobox`](https://ariakit.com/reference/combobox) element inside it.
- Fixed [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) to honor consumer-provided [`getPersistentElements`](https://ariakit.com/reference/dialog#getpersistentelements) callbacks, so interacting with the returned elements no longer dismisses a non-modal popover. Thanks to [@georgekaran](https://github.com/georgekaran).
- Fixed [`CompositeItem`](https://ariakit.com/reference/composite-item), and components based on it such as [`ComboboxItem`](https://ariakit.com/reference/combobox-item) and [`SelectItem`](https://ariakit.com/reference/select-item), briefly rendering as tabbable while a composite widget with [`virtualFocus`](https://ariakit.com/reference/composite-provider#virtualfocus) enabled mounts.
- Fixed disabled [`Select`](https://ariakit.com/reference/select) and [`ComboboxSelect`](https://ariakit.com/reference/combobox-select) controls so their values are omitted from form submission when [`accessibleWhenDisabled`](https://ariakit.com/reference/focusable#accessiblewhendisabled) is used or the visible control is rendered with an element that doesn't support the native `disabled` attribute. Thanks to [@georgekaran](https://github.com/georgekaran).
- Fixed [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure) so it no longer overrides a separate [`PopoverAnchor`](https://ariakit.com/reference/popover-anchor) as the popover positioning anchor. Thanks to [@bengry](https://github.com/bengry).
- Updated dependencies: `@ariakit/react-components@0.4.0`

## 0.4.35

This version adds custom typeahead labels for composite items and selected-state rendering for select items. It also improves disabled radio groups, hidden popover performance, nested <kbd>Esc</kbd> handling, dialogs across portals and shadow roots, multi-select combobox form values, typeahead with unmounted options, and composite virtual focus.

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
- Updated dependencies: `@ariakit/react-components@0.3.4`

## 0.4.34

- Fixed published packages omitting their build output. Thanks to [@shahednasser](https://github.com/shahednasser).
- Updated dependencies: `@ariakit/react-components@0.3.3`

## 0.4.33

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

This also applies to [`ComboboxCancel`](https://ariakit.com/reference/combobox-cancel), [`ComboboxDisclosure`](https://ariakit.com/reference/combobox-disclosure), [`CompositeItem`](https://ariakit.com/reference/composite-item), [`DialogDisclosure`](https://ariakit.com/reference/dialog-disclosure), [`DialogDismiss`](https://ariakit.com/reference/dialog-dismiss), [`Disclosure`](https://ariakit.com/reference/disclosure), [`FormPush`](https://ariakit.com/reference/form-push), [`FormRemove`](https://ariakit.com/reference/form-remove), [`HovercardDisclosure`](https://ariakit.com/reference/hovercard-disclosure), [`HovercardDismiss`](https://ariakit.com/reference/hovercard-dismiss), [`MenuButton`](https://ariakit.com/reference/menu-button), [`MenuDismiss`](https://ariakit.com/reference/menu-dismiss), [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure), [`PopoverDismiss`](https://ariakit.com/reference/popover-dismiss), [`Select`](https://ariakit.com/reference/select), [`SelectDismiss`](https://ariakit.com/reference/select-dismiss), [`Tab`](https://ariakit.com/reference/tab), and [`ToolbarItem`](https://ariakit.com/reference/toolbar-item) when they render their default native button.

### Other updates

- Improved React component mount performance by 12–21% in browser benchmarks.
- Reduced React store subscription overhead by skipping listeners when setter callbacks are absent and reading four related [`DisclosureContent`](https://ariakit.com/reference/disclosure-content) state values through one subscription, including in [`TabPanel`](https://ariakit.com/reference/tab-panel) and [`Dialog`](https://ariakit.com/reference/dialog) components.
- Improved store performance across targeted benchmarks, reaching up to 49× the previous throughput.
- Deprecated the [`useValue`](https://ariakit.com/reference/use-form-store#usevalue), [`useValidate`](https://ariakit.com/reference/use-form-store#usevalidate), and [`useSubmit`](https://ariakit.com/reference/use-form-store#usesubmit) methods of [`useFormStore`](https://ariakit.com/reference/use-form-store) in favor of the new top-level form hooks.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) moving focus between Korean IME composition steps. Thanks to [@flex-kwoncheol](https://github.com/flex-kwoncheol).
- Fixed controlled `NaN` values from unnecessarily firing setter callbacks in React stores, including [`useCheckboxStore`](https://ariakit.com/reference/use-checkbox-store) and [`useRadioStore`](https://ariakit.com/reference/use-radio-store).
- Fixed [`Focusable`](https://ariakit.com/reference/focusable) and components built on it, such as [`Button`](https://ariakit.com/reference/button), to clear focus-visible styling when [`focusable`](https://ariakit.com/reference/focusable#focusable-1) becomes `false`.
- Fixed store subscriptions to respond consistently to updates made with `NaN` keys.
- Updated dependencies: `@ariakit/react-components@0.3.2`

## 0.4.32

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
- Updated dependencies: `@ariakit/react-components@0.3.1`

## 0.4.31

This version improves React form behavior and composite separators, including safer generated field name paths, form submission and validation that continue in background tabs, and explicit separator orientation handling.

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

- Fixed [`ComboboxDisclosure`](https://ariakit.com/reference/combobox-disclosure) to honor `event.preventDefault()` in `onMouseDown` before moving focus to the [`Combobox`](https://ariakit.com/reference/combobox) input.
- Fixed [`ComboboxItem`](https://ariakit.com/reference/combobox-item) so non-paste Ctrl/Cmd character shortcuts preserve focus and the combobox value when virtual focus is disabled, while paste shortcuts still route to the input.
- Fixed [`ComboboxItemValue`](https://ariakit.com/reference/combobox-item-value) so overlapping user input matches are rendered without duplicated text.
- Fixed [`Combobox`](https://ariakit.com/reference/combobox) inline autocomplete so decomposed Unicode input no longer produces misspelled completion values.
- Fixed [`Composite`](https://ariakit.com/reference/composite) keyboard paging and [`Combobox`](https://ariakit.com/reference/combobox) scroll behavior for elements rendered inside a same-origin iframe.
- Fixed [`Composite`](https://ariakit.com/reference/composite) base-element arrow key navigation in RTL composites, including components built on it such as [`Toolbar`](https://ariakit.com/reference/toolbar) and [`TabList`](https://ariakit.com/reference/tab-list).
- Improved [`FormControl`](https://ariakit.com/reference/form-control) and components built on it, such as [`FormInput`](https://ariakit.com/reference/form-input), [`FormCheckbox`](https://ariakit.com/reference/form-checkbox), and [`FormRadio`](https://ariakit.com/reference/form-radio), to avoid redundant form store subscriptions and item lookups while fields update.
- Fixed [`Form`](https://ariakit.com/reference/form) stealing focus into an invalid field when its items changed after a successful submission with [`resetOnSubmit`](https://ariakit.com/reference/form#resetonsubmit) set to `false`, so [`autoFocusOnSubmit`](https://ariakit.com/reference/form#autofocusonsubmit) again focuses the first invalid field only as a result of a failed submission.
- Fixed [`FormPush`](https://ariakit.com/reference/form-push) to focus the newly added field when pushing into arrays with existing values or arrays that start empty.
- Fixed [`useFormStore`](https://ariakit.com/reference/use-form-store) to ignore `__proto__` and `constructor` path segments in field names, preventing form state objects from being corrupted through prototype replacement.
- Fixed [`Form`](https://ariakit.com/reference/form) to focus the first invalid field in document order when invalid fields mount out of registration order.
- Fixed nested [`Hovercard`](https://ariakit.com/reference/hovercard) components so pressing Escape closes the topmost card even when focus is on another element. This also applies to components built on [`Dialog`](https://ariakit.com/reference/dialog).
- Fixed [`Hovercard`](https://ariakit.com/reference/hovercard) so it stays open when hovering content rendered inside an open shadow root. This also applies to components built on it, such as [`Tooltip`](https://ariakit.com/reference/tooltip) and [`Menu`](https://ariakit.com/reference/menu).
- Fixed text field detection for elements rendered inside same-origin iframes. This fixes [`Composite`](https://ariakit.com/reference/composite) keyboard navigation for iframe text fields, including components built on it such as [`Toolbar`](https://ariakit.com/reference/toolbar), and prevents [`Command`](https://ariakit.com/reference/command) and [`Combobox`](https://ariakit.com/reference/combobox) from treating iframe text fields as non-text fields.
- Improved public JSDoc comments for component and store options.
- Reduced extra [`Menu`](https://ariakit.com/reference/menu) renders when menu items re-register without changing the initial focus target.
- Fixed [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) to initialize boolean fields from [`defaultChecked`](https://ariakit.com/reference/menu-item-checkbox#defaultchecked) and controlled [`checked`](https://ariakit.com/reference/menu-item-checkbox#checked) props when the menu store has no default value.
- Fixed menubar and menu bar stores to reflect navigation updates immediately before initialization.
- Fixed a portaled [`Popover`](https://ariakit.com/reference/popover) or [`Dialog`](https://ariakit.com/reference/dialog) not receiving focus when reopened while a non-focusable element (such as a `display: none` file input) comes before the first focusable element in its content. This also fixes [`FormLabel`](https://ariakit.com/reference/form-label) focusing such a hidden element instead of the visible control.
- Fixed [`RadioGroup`](https://ariakit.com/reference/radio-group) so tabbing back into a group focuses the checked [`Radio`](https://ariakit.com/reference/radio) after another unchecked [`Radio`](https://ariakit.com/reference/radio) has received focus.
- Fixed [`SelectPopover`](https://ariakit.com/reference/select-popover) typeahead to skip disabled offscreen [`SelectItem`](https://ariakit.com/reference/select-item) placeholders.
- Fixed [`ToolbarContainer`](https://ariakit.com/reference/toolbar-container) so pressing <kbd>Backspace</kbd> or <kbd>Delete</kbd> on a focused container with an empty text field no longer steals focus from the field on the next typed character.
- Updated dependencies: `@ariakit/react-components@0.3.0`

## 0.4.30

### Improved `Dialog` performance

Opening a modal [`Dialog`](https://ariakit.com/reference/dialog) now marks and disables the elements outside the dialog in a single tree walk instead of two, tracks the dialog state with fewer store subscriptions, and finds the initial focus target without checking every tabbable element inside the dialog.

The scroll lock, the backdrop z-index synchronization, and the root-dialog bookkeeping also moved from passive effects to the layout phase, removing several forced style recalculations and layouts from the open path and applying the scroll lock before the dialog is first painted.

This also benefits components built on top of [`Dialog`](https://ariakit.com/reference/dialog), such as [`Popover`](https://ariakit.com/reference/popover), [`Menu`](https://ariakit.com/reference/menu), and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### Fixed `DisclosureContent` over-waiting to unmount with mixed transitions and animations

[`DisclosureContent`](https://ariakit.com/reference/disclosure-content) (and components built on top of it, such as [`Dialog`](https://ariakit.com/reference/dialog) and [`Popover`](https://ariakit.com/reference/popover)) could keep [`unmountOnHide`](https://ariakit.com/reference/disclosure-content#unmountonhide) content mounted longer than necessary when a transition and an animation were both applied and the longest delay and longest duration belonged to different properties.

The unmount timeout is now the longest per-property end time (`delay + duration`) across the transitions and animations, instead of the longest delay added to the longest duration, which could overestimate the real end time and keep [`unmountOnHide`](https://ariakit.com/reference/disclosure-content#unmountonhide) content mounted longer than necessary. A leftover `duration` or `delay` with no matching transition or animation (such as an `animation-duration` while `animation-name` is `none`) is also ignored now.

### Other updates

- Added an associated panel lookup to [`useTabStore`](https://ariakit.com/reference/use-tab-store), improving [`Tab`](https://ariakit.com/reference/tab) performance when resolving controlled panels.
- Improved [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) to avoid re-rendering default description tooltip anchors when the tooltip content id changes.
- Updated [`VisuallyHidden`](https://ariakit.com/reference/visually-hidden) to hide content with the modern `clip-path: inset(50%)` technique instead of the deprecated `clip` property. The same technique now applies to the other elements Ariakit hides visually, such as the [`Select`](https://ariakit.com/reference/select) value mirror and the [`Dialog`](https://ariakit.com/reference/dialog) dismiss button.
- Fixed [`CheckboxCheck`](https://ariakit.com/reference/checkbox-check) to avoid passing invalid function children to React while unchecked.
- Fixed the [`ComboboxGroup`](https://ariakit.com/reference/combobox-group) development error message to name the correct component.
- Improved [`ComboboxItemValue`](https://ariakit.com/reference/combobox-item-value) rendering performance.
- Fixed [`Command`](https://ariakit.com/reference/command) and the components that build on it, such as [`Button`](https://ariakit.com/reference/button), staying stuck in the active (`data-active`) state when the Space key is released while the Meta key is held, or after the element becomes disabled between keydown and keyup.
- Fixed [`CompositeTypeahead`](https://ariakit.com/reference/composite-typeahead) so typeahead text from one composite no longer affects another composite rendered on the same page.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) cleanup so stale nested dialog effects no longer restore page accessibility state while a newer effect is active.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) to reset outside-interaction focus tracking when reused dialogs reopen.
- Fixed [`FormPush`](https://ariakit.com/reference/form-push) and [`FormRemove`](https://ariakit.com/reference/form-remove) incorrectly matching sibling array fields whose names share a prefix (for example `tags` and `tags2`) and throwing when a field name contained regular expression special characters.
- Fixed [`useFormStore`](https://ariakit.com/reference/use-form-store) nested value updates so path segments like `-1`, `Infinity`, and `NaN` are treated as object keys instead of array indexes.
- Improved [`Hovercard`](https://ariakit.com/reference/hovercard) so nested hovercards no longer reinstall document mousemove listeners when they mount or unmount.
- Fixed [`MenuItemRadio`](https://ariakit.com/reference/menu-item-radio) to avoid forwarding the `defaultChecked` prop to rendered elements.
- Fixed [`Popover`](https://ariakit.com/reference/popover) to ignore stale async positioning updates after a newer positioning effect has started.
- Fixed merged refs in React components and [`Portal`](https://ariakit.com/reference/portal) to preserve React 19 callback ref cleanup functions while still detaching refs that don't return a cleanup.
- Updated dependencies: `@ariakit/react-components@0.2.0`

## 0.4.29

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

### Other updates

- Improved performance of components that subscribe to internal store state by upgrading the underlying [`@ariakit/store`](https://www.npmjs.com/package/@ariakit/store) package.
- Fixed [`Button`](https://ariakit.com/reference/button) to preserve React form pending state when submitted with the keyboard.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) to preserve closing animations when using [`unmountOnHide`](https://ariakit.com/reference/dialog#unmountonhide) with the controlled [`open`](https://ariakit.com/reference/dialog#open) and [`onClose`](https://ariakit.com/reference/dialog#onclose) props and no explicit store.
- Documented that [`removeValue`](https://ariakit.com/reference/use-form-store#removevalue) preserves array length by replacing removed items with `null`.
- Fixed runtime `process.env.NODE_ENV` checks in published package output, including test-only behavior and development warnings.
- Fixed rendering many [`Menu`](https://ariakit.com/reference/menu) components on the same page potentially causing a "Maximum update depth exceeded" error. [`MenuItem`](https://ariakit.com/reference/menu-item) elements now register only while the menu is visible, instead of registering on mount even while it's hidden.
- Fixed [`Tab`](https://ariakit.com/reference/tab) to move focus to the selected tab after a controlled [`selectedId`](https://ariakit.com/reference/tab-provider#selectedid) update while a tab has DOM focus.
- Fixed [`TooltipProvider`](https://ariakit.com/reference/tooltip-provider) to avoid a re-entrant loop when multiple tooltips are forced open at the same time.
- Updated dependencies: `@ariakit/react-components@0.1.2`

## 0.4.28

- Release artifacts now include npm trusted publishing provenance.
- Updated dependencies: `@ariakit/react-components@0.1.1`

## 0.4.27

- Fixed [`Menu`](https://ariakit.com/reference/menu) to respect the [`autoFocusOnShow`](https://ariakit.com/reference/menu#autofocusonshow) prop when set to `false` or when a callback returns `false`, while still allowing arrow keys to move focus into an already-open menu.
- Updated dependencies: `@ariakit/react-components@0.1.0`

## 0.4.26

This version focuses on bug fixes across [`Dialog`](https://ariakit.com/reference/dialog), [`Portal`](https://ariakit.com/reference/portal), [`Radio`](https://ariakit.com/reference/radio), [`Combobox`](https://ariakit.com/reference/combobox), and [`MenuButton`](https://ariakit.com/reference/menu-button), along with improvements to how portals behave inside fullscreen elements, how dialogs handle events in popup windows, and how [`Radio`](https://ariakit.com/reference/radio) groups automatically generate unique `name` attributes.

### Fixed events not handled in popup windows

[`Dialog`](https://ariakit.com/reference/dialog) and components that extend it, such as [`Menu`](https://ariakit.com/reference/menu) and [`Popover`](https://ariakit.com/reference/popover), now handle events correctly when rendered in a popup window opened via `window.open()`. [`hideOnEscape`](https://ariakit.com/reference/dialog#hideonescape), [`hideOnInteractOutside`](https://ariakit.com/reference/dialog#hideoninteractoutside), and focus restoration now use the content element's `ownerDocument` instead of the main window's `document` for event listeners.

### Fixed `Portal` not rendering inside fullscreen elements

[`Portal`](https://ariakit.com/reference/portal) was always appended to `document.body`, which made it invisible when an ancestor element entered fullscreen mode via the Fullscreen API. Portals are now automatically moved to `document.fullscreenElement` when it's active, and back to `document.body` when fullscreen is exited.

### Auto-generated `name` attribute for `Radio`

[`Radio`](https://ariakit.com/reference/radio) now automatically uses the [`RadioGroup`](https://ariakit.com/reference/radio-group) store's `id` as the default [`name`](https://ariakit.com/reference/radio#name) attribute when no explicit `name` prop is provided. This ensures consecutive [`RadioGroup`](https://ariakit.com/reference/radio-group) components have unique names, preventing the browser from treating all radio inputs as a single group and fixing Tab navigation and form submission issues.

### Other updates

- Fixed [`Combobox`](https://ariakit.com/reference/combobox) pressing Enter from submitting a parent form when the popover is open but has no matching items.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) not removing `data-enter` when closed after using the [`render`](https://ariakit.com/reference/dialog#render) prop to wrap the dialog element in an outer element.
- Fixed [`Dialog`](https://ariakit.com/reference/dialog) not restoring focus to the disclosure element when the dialog was opened and closed quickly in succession.
- Fixed [`MenuButton`](https://ariakit.com/reference/menu-button) `aria-haspopup` attribute changing from `"menu"` to `"dialog"` when opening a menu that contains a combobox.
- Fixed [`render`](https://ariakit.com/guide/composition) prop merging when the rendered element passes falsy `className` or event handler values such as `undefined` or `null`.
- Fixed `Math.random()` being called unconditionally when creating composite stores ([`useTabStore`](https://ariakit.com/reference/use-tab-store), [`useComboboxStore`](https://ariakit.com/reference/use-combobox-store), [`useSelectStore`](https://ariakit.com/reference/use-select-store), etc.), even when an explicit `id` prop was provided. This was causing Next.js build errors with `cacheComponents` enabled.
- Updated dependencies: `@ariakit/react-core@0.4.26`

## 0.4.25

### Clicking outside no longer restores focus to the disclosure element

[`Dialog`](https://ariakit.com/reference/dialog) and components that extend it (such as [`Menu`](https://ariakit.com/reference/menu) and [`Popover`](https://ariakit.com/reference/popover)) no longer restore focus to the disclosure element when the dialog is closed by clicking or right-clicking outside. This aligns with native HTML `<dialog>` and `popover` behavior where trigger buttons don't receive focus when you interact outside.

Focus is still restored normally when the dialog is closed by other means, such as pressing Escape, selecting a menu item, or calling `store.hide()` programmatically. In these cases the disclosure element is now focused with default browser scrolling instead of `preventScroll`.

### Improved Safari focus behavior for buttons, checkboxes, and radio buttons

On Safari, buttons, checkboxes, and radio buttons don't receive focus on mousedown like other browsers. Previously, this was handled by manually focusing the element in a `mousedown` handler. Now, an explicit `tabIndex` attribute is set on these elements in Safari, which causes the browser to focus them natively. This results in more predictable focus behavior and fewer timing-sensitive workarounds.

### Other updates

- Fixed a race condition in [`Dialog`](https://ariakit.org/reference/dialog) where the deferred auto-focus could steal focus from the disclosure element after the dialog was closed.
- Fixed [`formStore.setError()`](https://ariakit.org/reference/use-form-store#seterror) and [`formStore.setFieldTouched()`](https://ariakit.org/reference/use-form-store#setfieldtouched) failing to set values on nested array field paths such as `items.0.name`.
- Fixed [`SelectItem`](https://ariakit.com/reference/select-item) store item `children` property reflecting the [`value`](https://ariakit.com/reference/select-item#value) prop instead of the actual rendered text content.
- Fixed [`MenuButton`](https://ariakit.com/reference/menu-button) to preserve [`accessibleWhenDisabled`](https://ariakit.com/reference/menu-button#accessiblewhendisabled) behavior when composed with a rendered [`Button`](https://ariakit.com/reference/button).
- Fixed [`Menu`](https://ariakit.org/reference/menu) with [`modal`](https://ariakit.org/reference/menu#modal) and [`getPersistentElements`](https://ariakit.org/reference/menu#getpersistentelements) so focusing a persistent [`MenuButton`](https://ariakit.org/reference/menu-button) doesn't immediately move focus back to the menu.
- Fixed [`TabPanel`](https://ariakit.com/reference/tab-panel) not re-evaluating tabbable children when the panel becomes visible.
- Fixed components not dropping their internal `aria-labelledby` when `aria-label` is passed.
- Updated dependencies: `@ariakit/react-core@0.4.25`

## 0.4.24

This release improves React combobox and form reliability, including preserved combobox input and popover scroll position during result updates, more predictable focus behavior after filtering selects on iOS Safari, proper isolation of [`FormRadio`](https://ariakit.org/reference/form-radio) groups inside nested composite widgets, safer handling of explicitly undefined [`id`](https://ariakit.org/reference/select-item#id) props, and better generic typing for [`CheckboxProvider`](https://ariakit.org/reference/checkbox-provider) wrappers.

### Improved `CheckboxProvider` generic typing

This fixes TypeScript errors when wrapping [`CheckboxProvider`](https://ariakit.org/reference/checkbox-provider) in generic React components. Controlled and uncontrolled checkbox group wrappers now type-check correctly without requiring non-null assertions on values such as `defaultValue`.

Before, generic wrappers often needed a non-null assertion to satisfy the provider props:

```tsx {15}
interface CheckboxCardGridProps<T extends string | number> extends Pick<
  Ariakit.CheckboxProviderProps<T>,
  "value" | "setValue" | "defaultValue"
> {}

function CheckboxCardGrid<T extends string | number>({
  value,
  setValue,
  defaultValue,
}: CheckboxCardGridProps<T>) {
  return (
    <CheckboxProvider
      value={value}
      setValue={setValue}
      defaultValue={defaultValue!}
    />
  );
}
```

Now the same wrapper can type-check without the workaround:

```tsx {4}
<CheckboxProvider
  value={value}
  setValue={setValue}
  defaultValue={defaultValue}
/>
```

### Fixed `Combobox` input scroll position resetting

When a [`Combobox`](https://ariakit.org/reference/combobox) input's text overflowed its width, the input's horizontal scroll position reset to the beginning each time the results changed. This happened because the virtual focus mechanism briefly moved DOM focus to the active item and back when [`autoSelect`](https://ariakit.org/reference/combobox#autoselect) was enabled, causing browsers to reset the input's internal `scrollLeft`.

The scroll position is now preserved across these focus transitions.

### Fixed `FormRadio` registering to ancestor composite stores

[`FormRadio`](https://ariakit.org/reference/form-radio) items nested inside components like [`TabPanel`](https://ariakit.org/reference/tab-panel) were incorrectly registering to the tab store, causing arrow keys in the tab list to navigate to radio items instead of other tabs. [`FormRadioGroup`](https://ariakit.org/reference/form-radio-group) now resets the composite context for its children, preventing form radio items from being picked up by unrelated parent stores.

### Other updates

- Fixed [`ComboboxPopover`](https://ariakit.org/reference/combobox-popover) scroll position resetting when items change in multi-select mode (e.g., during infinite scroll).
- Fixed [`SelectItem`](https://ariakit.org/reference/select-item) stealing focus from the combobox input when the selected item reappears after filtering, which dismissed the keyboard on iOS Safari.
- Fixed components crashing with "Maximum call stack size exceeded" when the [`id`](https://ariakit.org/reference/select-item#id) prop is explicitly passed as `undefined`.
- Updated dependencies: `@ariakit/react-core@0.4.24`

## 0.4.23

- Fixed [`ComboboxDisclosure`](https://ariakit.org/reference/combobox-disclosure) so pressing Escape closes [`ComboboxPopover`](https://ariakit.org/reference/combobox-popover) when the popover starts open and the [`Combobox`](https://ariakit.org/reference/combobox) input is auto-focused.
- Updated dependencies: `@ariakit/react-core@0.4.23`

## 0.4.22

- Fixed [`MenuItemRadio`](https://ariakit.org/reference/menu-item-radio) so controlled reset states are reflected correctly by the menu item and [`MenuItemCheck`](https://ariakit.org/reference/menu-item-check).
- Updated dependencies: `@ariakit/react-core@0.4.22`

## 0.4.21

- Fixed an error when trying to reach focusable elements within iframes.
- Fixed issues with React 19 types.
- Updated dependencies: `@ariakit/react-core@0.4.21`

## 0.4.20

- Fixed `RefObject` types for React 19.
- Updated packages to target ES2018 (previously ES2017).
- Updated dependencies: `@ariakit/react-core@0.4.20`

## 0.4.19

- Updated `Array` types to `ReadonlyArray` for better compatibility.
- Fixed the automatic border width on [`PopoverArrow`](https://ariakit.org/reference/popover-arrow) to account for the device pixel ratio.
- Updated dependencies: `@ariakit/react-core@0.4.19`

## 0.4.18

### Improved Combobox performance

Thanks to [@iamakulov](https://github.com/iamakulov), the [Combobox](https://ariakit.org/components/combobox) component now opens ~30% faster by removing unnecessary calls to an internal function that adds global event listeners. See the [pull request](https://github.com/ariakit/ariakit/pull/4860) for more details.

### Other updates

- Improved [`PopoverArrow`](https://ariakit.org/reference/popover-arrow) default appearance when using semi-transparent borders.
- Updated dependencies: `@ariakit/react-core@0.4.18`

## 0.4.17

- Restored support for React 17 in [`PopoverArrow`](https://ariakit.org/reference/popover-arrow).
- Updated dependencies: `@ariakit/react-core@0.4.17`

## 0.4.16

### Improved `PopoverArrow`

The [`PopoverArrow`](https://ariakit.org/reference/popover-arrow) component now attempts to infer its border width from the popover’s `box-shadow` style when all lengths are `0px` and the spread radius exceeds `0px` (e.g., `box-shadow: 0 0 0 1px black`), which is commonly known as a "ring". If the border width cannot be inferred, you can use the new [`borderWidth`](https://ariakit.org/reference/popover-arrow#borderwidth) prop to define it. This ensures a consistent size regardless of the arrow's size, which wasn't achievable before when manually setting the CSS `stroke-width` property.

In addition, the arrow’s SVG path has been slightly modified to be more angled in the pointing direction. Note that you can always provide your own SVG using the `children` prop.

### Scrolling behavior when closing dialogs and popovers

When hiding a dialog or popover, the [`finalFocus`](https://ariakit.org/reference/dialog#finalfocus) element will no longer scroll into view. This change prevents scrolling issues when the element lies outside the viewport and mirrors the behavior of native HTML dialog and popover elements.

### Other updates

- Fixed [`data-focus-visible`](https://ariakit.org/guide/styling#data-focus-visible) attribute removal on lower-end devices.
- Fixed [Select](https://ariakit.org/components/select) not passing down the [`disabled`](https://ariakit.org/reference/select#disabled) prop to the native select element.
- Fixed [Dialog](https://ariakit.org/components/dialog) initial focus behavior in Safari for non-focusable elements.
- Fixed `valid` state not updating on [Form](https://ariakit.org/components/form).
- Fixed [`moveOnKeyPress`](https://ariakit.org/reference/composite#moveonkeypress) being triggered with composition text commands.
- Updated dependencies: `@ariakit/react-core@0.4.16`

## 0.4.15

- Fixed a regression on [Hovercard](https://ariakit.org/components/hovercard) that sometimes prevented it from closing when other popups were opened.
- Fixed typings for [`onSubmit`](https://ariakit.org/reference/use-form-store#onsubmit) and [`onValidate`](https://ariakit.org/reference/use-form-store#onvalidate).
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.15`

## 0.4.14

### Improved performance on composite widgets

Composite item components such as [`ComboboxItem`](https://ariakit.org/reference/combobox-item) and [`SelectItem`](https://ariakit.org/reference/select-item) now render 20-30% faster compared to Ariakit v0.4.13.

This enhancement should decrease the time needed to render large collections of items in composite widgets and improve the Interaction to Next Paint (INP) metric. We're working on further optimizations to make composite widgets even faster in future releases.

### Combobox auto-scroll

The [`Combobox`](https://ariakit.org/reference/combobox) component now scrolls the list to the top while typing when the [`autoSelect`](https://ariakit.org/reference/combobox#autoselect) prop is disabled.

The behavior is now consistent with the [`autoSelect`](https://ariakit.org/reference/combobox#autoselect) prop, except the first item won't be automatically focused.

### Other updates

- Fixed the [`item`](https://ariakit.org/reference/use-collection-store#item) method to prevent it from returning items that have been removed from the collection store.
- Fixed the [`item`](https://ariakit.org/reference/use-menu-store#item) method when keeping different menu stores in sync.
- Added [`id`](https://ariakit.org/reference/use-composite-store#id) prop to composite stores.
- Fixed composite typeahead functionality when rendering virtualized lists.
- Fixed [`SelectValue`](https://ariakit.org/reference/select-value) to display the [`fallback`](https://ariakit.org/reference/select-value#fallback) when the value is an empty array or string.
- Fixed an issue where composite widgets might not navigate to the correct item when pressing <kbd>↑</kbd> while the composite base element was focused.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.14`

## 0.4.13

### Accessible composite widgets with invalid `activeId`

We've improved the logic for composite widgets such as [Tabs](https://ariakit.org/components/tab) and [Toolbar](https://ariakit.org/components/toolbar) when the [`activeId`](https://ariakit.org/reference/composite-provider#activeid) state points to an element that is disabled or missing from the DOM. This can happen if an item is dynamically removed, disabled, or lazily rendered, potentially making the composite widget inaccessible to keyboard users.

Now, when the [`activeId`](https://ariakit.org/reference/composite-provider#activeid) state is invalid, all composite items will remain tabbable, enabling users to <kbd>Tab</kbd> into the composite widget. Once a composite item receives focus or the element referenced by the [`activeId`](https://ariakit.org/reference/composite-provider#activeid) state becomes available, the roving tabindex behavior is restored.

### Other updates

- Fixed regression in [`focusShift`](https://ariakit.org/reference/composite-provider#focusshift).
- Fixed [Radio](https://ariakit.org/components/radio) to prevent `onChange` from triggering on radios that are already checked.
- Fixed [`DisclosureContent`](https://ariakit.org/reference/disclosure-content) setting an incorrect `animating` state value during enter animations.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.13`

## 0.4.12

### Tab panels with scroll restoration

Ariakit now supports scroll restoration for the [`TabPanel`](https://ariakit.org/reference/tab-panel) component. This allows you to control whether and how the scroll position is restored when switching tabs.

To enable scroll restoration, use the new [`scrollRestoration`](https://ariakit.org/reference/tab-panel#scrollrestoration) prop:

```jsx
// Restores the scroll position of the tab panel element when switching tabs
<TabPanel scrollRestoration />
```

By default, the scroll position is restored when switching tabs. You can set it to `"reset"` to return the scroll position to the top of the tab panel when changing tabs. Use the [`scrollElement`](https://ariakit.org/reference/tab-panel#scrollelement) prop to specify a different scrollable element:

```jsx
// Resets the scroll position of a different scrollable element
<div className="overflow-auto">
  <TabPanel
    scrollRestoration="reset"
    scrollElement={(panel) => panel.parentElement}
  />
</div>
```

### Full height dialogs and on-screen virtual keyboards

A new [`--dialog-viewport-height`](https://ariakit.org/guide/styling#--dialog-viewport-height) CSS variable has been added to the [Dialog](https://ariakit.org/components/dialog) component. This variable exposes the height of the visual viewport, considering the space taken by virtual keyboards on mobile devices. Use this CSS variable when you have input fields in your dialog to ensure it always fits within the visual viewport:

```css
.dialog {
  max-height: var(--dialog-viewport-height, 100dvh);
}
```

### Overriding composite state for specific methods

The [`next`](https://ariakit.org/reference/use-composite-store#next), [`previous`](https://ariakit.org/reference/use-composite-store#previous), [`up`](https://ariakit.org/reference/use-composite-store#up), and [`down`](https://ariakit.org/reference/use-composite-store#down) methods of the [composite store](https://ariakit.org/reference/use-composite-store) now accept an object as the first argument to override the composite state for that specific method. For example, you can pass a different [`activeId`](https://ariakit.org/reference/use-composite-store#activeid) value to the [`next`](https://ariakit.org/reference/use-composite-store#next) method so it returns the next item based on that value rather than the current active item in the composite store:

```js
const store = useCompositeStore({ defaultActiveId: "item1" });
const item3 = store.next({ activeId: "item2" });
```

It's important to note that the composite state is not modified when using this feature. The state passed to these methods is used solely for that specific method call.

### Other updates

- Fixed the ability to <kbd>Tab</kbd> out of a nested [Menu](https://ariakit.org/components/menu) within a modal [Dialog](https://ariakit.org/components/dialog).
- Fixed CJS build on Next.js.
- Enhanced performance on [Dialog](https://ariakit.org/components/dialog) backdrops.
- Fixed [`Tab`](https://ariakit.org/reference/tab) to pass the [`rowId`](https://ariakit.org/reference/tab#rowid) prop when used with other composite widgets.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.12`

## 0.4.11

### Tabs inside animated Combobox or Select

When rendering [Tab](https://ariakit.org/components/tab) inside [Combobox](https://ariakit.org/components/combobox) or [Select](https://ariakit.org/components/select), it now waits for the closing animation to finish before restoring the tab with the selected item. This should prevent an inconsistent UI where the tab is restored immediately while the content is still animating out. See [Select with Combobox and Tabs](https://ariakit.org/examples/select-combobox-tab).

### Other updates

- Updated [Combobox](https://ariakit.org/components/combobox) to immediately reset the [`activeId`](https://ariakit.org/reference/use-combobox-store#activeid) upon closing the popover.
- Removed delay when applying the [`data-focus-visible`](https://ariakit.org/guide/styling#data-focus-visible) attribute.
- Fixed mouse down on [`MenuButton`](https://ariakit.org/reference/menu-button) hiding the menu on Safari.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.11`

## 0.4.10

- Fixed a regression introduced in `v0.4.8` that set the default value of the [`accessibleWhenDisabled`](https://ariakit.org/reference/tab#accessiblewhendisabled) prop to `false` on [`Tab`](https://ariakit.org/reference/tab).
- Updated dependencies: `@ariakit/react-core@0.4.10`

## 0.4.9

### New `useStoreState` hook

The [`useStoreState`](https://ariakit.org/reference/use-store-state) hook is now part of the public API. Previously used internally by dynamic `useState` hooks from Ariakit store objects, it is now available in the `@ariakit/react` package to ensure compatibility with the new React Compiler.

The following snippets are equivalent:

```js
const combobox = useComboboxStore();
const value = combobox.useState("value");
```

```js
const combobox = useComboboxStore();
const value = useStoreState(combobox, "value");
```

Besides working better with the new React Compiler, [`useStoreState`](https://ariakit.org/reference/use-store-state) is more flexible than `store.useState` as it accepts a store that is `null` or `undefined`, in which case the returned value will be `undefined`. This is useful when you're reading a store from a context that may not always be available:

```js
const combobox = useComboboxContext();
const value = useStoreState(combobox, "value");
```

### New `ComboboxValue` component

A [`ComboboxValue`](https://ariakit.org/reference/combobox-value) component is now available. This _value_ component displays the current value of the combobox input without rendering any DOM elements or taking any HTML props. You can optionally pass a function as a child returning any React node based on the current value:

```jsx
<ComboboxProvider>
  <Combobox />
  <ComboboxValue>{(value) => `Current value: ${value}`}</ComboboxValue>
</ComboboxProvider>
```

### `aria-selected` on composite items

Composite items like [`ComboboxItem`](https://ariakit.org/reference/combobox-item) no longer have the `aria-selected` attribute automatically set when focused. This attribute was previously used to address an old bug in Google Chrome, but it's no longer needed. Now, it's only set when the item is actually selected, such as in a select widget or a multi-selectable combobox.

This change shouldn't affect most users since the `aria-selected` attribute is not part of the public API and is not recommended as a [CSS selector](https://ariakit.org/guide/styling#css-selectors) (use [`[data-active-item]`](https://ariakit.org/guide/styling#data-active-item) instead). However, if you have snapshot tests, you may need to update them.

### Other updates

- Added [`userValue`](https://ariakit.org/reference/combobox-item-value#uservalue) prop to [`ComboboxItemValue`](https://ariakit.org/reference/combobox-item-value).
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.9`

## 0.4.8

### Accessing selected tabs when disabled

A [Tab](https://ariakit.org/components/tab) component that is both selected and disabled will now remain accessible to keyboard focus even if the [`accessibleWhenDisabled`](https://ariakit.org/reference/tab#accessiblewhendisabled) prop is set to `false`. This ensures users can navigate to other tabs using the keyboard.

### Other updates

- Fixed [Dialog](https://ariakit.org/components/dialog) to prevent smooth scrolling on hide.
- Fixed [Hovercard](https://ariakit.org/components/hovercard) unexpectedly hiding when scrolling in Safari.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.8`

## 0.4.7

### New `SelectValue` component

A [`SelectValue`](https://ariakit.org/reference/select-value) component is now available. This is a _value_ component, which means it doesn't render any DOM elements and, as a result, doesn't take HTML props. Optionally, it can use a [`fallback`](https://ariakit.org/reference/select-value#fallback) prop as a default value if the store's [`value`](https://ariakit.org/reference/use-select-store#value) is `undefined`:

```jsx
<Select>
  <SelectValue fallback="Select a value" />
  <SelectArrow />
</Select>
```

### Other updates

- Added React 19 to peer dependencies.
- Fixed [`autoSelect`](https://ariakit.org/reference/combobox#autoselect) behavior with virtualized lists on mobile devices.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.7`

## 0.4.6

### Nested `SelectList`

The [`SelectList`](https://ariakit.org/reference/select-list) component can now be nested within a [`SelectPopover`](https://ariakit.org/reference/select-popover). This lets you render additional elements inside the popover without breaking the accessibility tree. The ARIA roles will be automatically adjusted to ensure a valid accessibility tree:

```jsx {6-9}
<SelectProvider>
  <Select />
  <SelectPopover>
    <SelectHeading>Fruits</SelectHeading>
    <SelectDismiss />
    <SelectList>
      <SelectItem value="Apple" />
      <SelectItem value="Banana" />
    </SelectList>
  </SelectPopover>
</SelectProvider>
```

### New Select components

Two new components have been added to the [Select](https://ariakit.org/components/select) module: [`SelectHeading`](https://ariakit.org/reference/select-heading) and [`SelectDismiss`](https://ariakit.org/reference/select-dismiss).

You can use them alongside [`SelectList`](https://ariakit.org/reference/select-list) to add a heading and a dismiss button to the select popover:

```jsx {4,5}
<SelectProvider>
  <Select />
  <SelectPopover>
    <SelectHeading>Fruits</SelectHeading>
    <SelectDismiss />
    <SelectList>
      <SelectItem value="Apple" />
      <SelectItem value="Banana" />
    </SelectList>
  </SelectPopover>
</SelectProvider>
```

### `--popover-transform-origin`

The [Popover](https://ariakit.org/components/popover) components now expose a [`--popover-transform-origin`](https://ariakit.org/guide/styling#--popover-transform-origin) CSS variable. You can use this to set the `transform-origin` property for the popover content element in relation to the anchor element:

```css
.popover {
  transform-origin: var(--popover-transform-origin);
}
```

### Opening `SelectPopover` on click

To ensure uniformity across all dropdown buttons in the library, the [`SelectPopover`](https://ariakit.org/reference/select-popover) now opens when you click on the [`Select`](https://ariakit.org/reference/select) component, instead of on mouse/touch/pointer down.

This change also resolves a problem where the `:active` state wouldn't be triggered on the select button due to a focus change on mousedown.

### Other updates

- Fixed `ref` warning in React 19.
- Ensured [Combobox](https://ariakit.org/components/combobox) uses roving tabindex to manage focus on mobile Safari.
- Added a new `listElement` state to the Select store.
- Improved use of [Tab](https://ariakit.org/components/tab) components within [Select](https://ariakit.org/components/select) widgets.
- Fixed `data-focus-visible` being applied after a `blur` event.
- Fixed composite items not scrolling into view in Safari.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.6`

## 0.4.5

### Multi-selectable Combobox with inline autocomplete

When rendering a [Multi-selectable Combobox](https://ariakit.org/examples/combobox-multiple) with the [`autoComplete`](https://ariakit.org/reference/combobox#autocomplete) prop set to `"inline"` or `"both"`, the completion string will no longer be inserted into the input upon deselecting an item. This is because the completion string generally represents an addition action, whereas deselecting an item is a removal action.

### Other updates

- Updated [`Combobox`](https://ariakit.org/reference/combobox) to no longer use `ReactDOM.flushSync` when updating the value.
- Added new [`resetValueOnSelect`](https://ariakit.org/reference/combobox-item#resetvalueonselect) prop to [`ComboboxItem`](https://ariakit.org/reference/combobox-item).
- Added new [`resetValue`](https://ariakit.org/reference/use-combobox-store#resetvalue) method to combobox store.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.5`

## 0.4.4

### Combobox `autoFocusOnHide` behavior

Previously, the [`autoFocusOnHide`](https://ariakit.org/reference/combobox-popover#autofocusonhide) feature on [`ComboboxPopover`](https://ariakit.org/reference/combobox-popover) was turned off by default. Most of the time, this didn't have any practical impact because the combobox input element was already focused when the popover was hidden.

Now, this feature is enabled by default and should work consistently even when [`virtualFocus`](https://ariakit.org/reference/combobox-provider#virtualfocus) is set to `false`.

### Better SVG strokes

The `strokeWidth` property on SVG elements rendered by [`CheckboxCheck`](https://ariakit.org/reference/checkbox-check), [`ComboboxCancel`](https://ariakit.org/reference/combobox-cancel), [`ComboboxDisclosure`](https://ariakit.org/reference/combobox-disclosure), [`DialogDismiss`](https://ariakit.org/reference/dialog-dismiss), [`HovercardDisclosure`](https://ariakit.org/reference/hovercard-disclosure), [`PopoverDisclosureArrow`](https://ariakit.org/reference/popover-disclosure-arrow), and all components that use any of these now defaults to `1.5px` instead of `1.5pt`. This should make the strokes slightly thinner.

Remember, you can always override the SVG element rendered by these components by rendering custom `children`.

### Minimum value length to show combobox options

A new [`showMinLength`](https://ariakit.org/reference/combobox#showminlength) prop has been added to the [`Combobox`](https://ariakit.org/reference/combobox) component. This prop lets you set the minimum length of the value before the combobox options appear. The default value is `0`.

```jsx
<Combobox showMinLength={2} />
```

Previously, achieving this behavior required combining three separate props: [`showOnChange`](https://ariakit.org/reference/combobox#showonchange), [`showOnClick`](https://ariakit.org/reference/combobox#showonclick), and [`showOnKeyPress`](https://ariakit.org/reference/combobox#showonkeypress). We've added this prop to simplify this common task.

These props continue to work as expected as they can be used to customize the behavior for each distinct event.

### Rendering composite items as input elements

We've added the ability to render [`CompositeItem`](https://ariakit.org/reference/composite-item) as an input element using the [`render`](https://ariakit.org/reference/composite-item#render) prop:

```jsx
<CompositeItem render={<input />} />
```

Before, you could only do this with the experimental `CompositeInput` component. Now, this functionality is integrated directly into the [`CompositeItem`](https://ariakit.org/reference/composite-item) component.

### Other updates

- Fixed [`Dialog`](https://ariakit.org/reference/dialog) calling [`autoFocusOnHide`](https://ariakit.org/reference/dialog#autofocusonhide) twice.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.4`

## 0.4.3

- Fixed TypeScript types for `ref`.
- Fixed [`CompositeItem`](https://ariakit.org/reference/composite-item) occasionally failing to set the [`activeId`](https://ariakit.org/reference/use-composite-store#activeid) state on focus.
- Fixed [`unmountOnHide`](https://ariakit.org/reference/tab-panel#unmountonhide) prop not working on [`TabPanel`](https://ariakit.org/reference/tab-panel) without [`tabId`](https://ariakit.org/reference/tab-panel#tabid).
- Fixed regression in `v0.4.2` that caused nested tabs to stop working.
- Added new [`combobox`](https://ariakit.org/reference/tab-provider#combobox) property to tab store.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.3`

## 0.4.2

### Tooltip behavior improvements

When using [Tooltip](https://ariakit.org/components/tooltip) components alongside elements that move focus upon clicking (like [`MenuButton`](https://ariakit.org/reference/menu-button), which moves focus to its [`Menu`](https://ariakit.org/reference/menu) when clicked), the tooltip will now stop from appearing after the user clicks the anchor element. It will only show when the mouse leaves and re-enters the anchor element.

This was already the case when tooltips had no [`timeout`](https://ariakit.org/reference/tooltip-provider#timeout). Now, the behavior is consistent regardless of the timeout value.

### Combobox with Tabs

[Tab](https://ariakit.org/components/tab) components can now be rendered as part of other composite widgets, like [Combobox](https://ariakit.org/components/combobox). The following structure should work seamlessly:

```jsx "TabProvider" "TabList" "Tab" "TabPanel"
<ComboboxProvider>
  <Combobox />
  <ComboboxPopover>
    <TabProvider>
      <TabList>
        <Tab />
      </TabList>
      <TabPanel unmountOnHide>
        <ComboboxList>
          <ComboboxItem />
        </ComboboxList>
      </TabPanel>
    </TabProvider>
  </ComboboxPopover>
</ComboboxProvider>
```

### Other updates

- Fixed `inert` behavior on older browsers.
- Fixed [Portal](https://ariakit.org/components/portal) rendering extra `span` even when the [`portal`](https://ariakit.org/reference/portal#portal-1) prop is `false`.
- Fixed [`Focusable`](https://ariakit.org/reference/focusable) to identify `summary` as a native tabbable element.
- Added [`Role.summary`](https://ariakit.org/reference/role) component.
- Improved typeahead functionality on unmounted composite items.
- Added new [`composite`](https://ariakit.org/reference/tab-provider#composite) property to tab store.
- Added new [`hideWhenEmpty`](https://ariakit.org/reference/combobox-cancel#hidewhenempty) prop to [`ComboboxCancel`](https://ariakit.org/reference/combobox-cancel).
- Added support for nested [`ComboboxList`](https://ariakit.org/reference/combobox-list).
- Added [`unmountOnHide`](https://ariakit.org/reference/tab-panel#unmountonhide) prop to [`TabPanel`](https://ariakit.org/reference/tab-panel).
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.2`

## 0.4.1

### New `autoSelect` mode

The [`autoSelect`](https://ariakit.org/reference/combobox#autoselect) prop of the [`Combobox`](https://ariakit.org/reference/combobox) component now accepts a new `"always"` value:

```jsx
<Combobox autoSelect="always" />
```

When using this value, the first enabled item will automatically gain focus when the list shows up, as well as when the combobox input value changes (which is the behavior of the [`autoSelect`](https://ariakit.org/reference/combobox#autoselect) prop when set to `true`).

### `ComboboxItem` losing focus too early

Some tweaks were made to the [`ComboboxItem`](https://ariakit.org/reference/combobox-item) component to ensure it doesn't lose focus right after a click or <kbd>Escape</kbd> keystroke when the combobox popover is animated. This should avoid an inconsistent UI as the popover plays its exit animation.

### Other updates

- Added [`disclosure`](https://ariakit.org/reference/use-disclosure-store#disclosure-1) property to disclosure stores.
- Added [`blurActiveItemOnClick`](https://ariakit.org/reference/combobox#bluractiveitemonclick) prop to [`Combobox`](https://ariakit.org/reference/combobox).
- Added [`showOnClick`](https://ariakit.org/reference/combobox#showonclick) prop to [`Combobox`](https://ariakit.org/reference/combobox).
- Added [`showOnKeyPress`](https://ariakit.org/reference/combobox#showonkeypress) prop to [`Combobox`](https://ariakit.org/reference/combobox).
- Fixed [`DisclosureContent`](https://ariakit.org/reference/disclosure-content) components losing their ref value on fast refresh.
- Improved JSDocs.
- Updated dependencies: `@ariakit/react-core@0.4.1`

## 0.4.0

This version introduces enhanced support for CSS animations and transitions, along with a few breaking changes for quite specific cases. The majority of users won't be impacted by these.

Please review the brief notes following the **BREAKING** labels on each update to determine if any changes are needed in your code.

### Improved animation support

**BREAKING** if you have popups with CSS animation/transition, but aren't using the [`animated`](https://ariakit.org/reference/disclosure-provider#animated) prop.

This version enhances support for CSS animations and transitions on Ariakit components that use [Disclosure](https://ariakit.org/components/disclosure). This includes [Dialog](https://ariakit.org/components/dialog), [Popover](https://ariakit.org/components/popover), [Combobox](https://ariakit.org/components/combobox), [Select](https://ariakit.org/components/select), [Hovercard](https://ariakit.org/components/hovercard), [Menu](https://ariakit.org/components/menu), and [Tooltip](https://ariakit.org/components/tooltip).

These components now support _enter_ and _leave_ transitions and animations right out of the box, eliminating the need to provide an explicit [`animated`](https://ariakit.org/reference/disclosure-provider#animated) prop. If an enter animation is detected, the component will automatically wait for a leave animation to complete before unmounting or hiding itself.

This means that if you've set any CSS animation/transition property on a dialog and didn't previously specify the [`animated`](https://ariakit.org/reference/disclosure-provider#animated) prop, you might now notice a delay when closing the dialog. If this isn't what you want, you can turn off the CSS animation/transition using the [`[data-leave]`](https://ariakit.org/guide/styling#data-leave) selector:

```css
.dialog[data-leave] {
  transition: unset;
}
```

Use the [`[data-enter]`](https://ariakit.org/guide/styling#data-enter) selector to apply CSS transitions. For CSS animations, use the newly introduced [`[data-open]`](https://ariakit.org/guide/styling#data-open) selector. The [`[data-leave]`](https://ariakit.org/guide/styling#data-leave) selector can be used for both transitions and animations.

### `ComboboxList` is no longer focusable

**BREAKING** if you're using the [`ComboboxList`](https://ariakit.org/reference/combobox-list) component directly with [`Focusable`](https://ariakit.org/reference/focusable) props.

The [`ComboboxList`](https://ariakit.org/reference/combobox-list) component is no longer focusable and doesn't accept focusable props such as [`autoFocus`](https://ariakit.org/reference/focusable#autofocus), [`disabled`](https://ariakit.org/reference/focusable#disabled), and [`onFocusVisible`](https://ariakit.org/reference/focusable#onfocusvisible) anymore. If you need focusable features specifically on the [`ComboboxList`](https://ariakit.org/reference/combobox-list) component, you can use [composition](https://ariakit.org/guide/composition) to render it as a [`Focusable`](https://ariakit.org/reference/focusable) component.

Before:

```jsx
<ComboboxList disabled />
```

After:

```jsx
<ComboboxList render={<Focusable disabled />} />
```

### Composite widgets with `grid` role

**BREAKING** if you're manually setting the `role="grid"` prop on a composite widget.

Ariakit automatically assigns the `role` prop to all composite items to align with the container `role`. For example, if [`SelectPopover`](https://ariakit.org/reference/select-popover) has its role set to `listbox` (which is the default value), its owned [`SelectItem`](https://ariakit.org/reference/select-item) elements will automatically get their role set to `option`.

In previous versions, this was also valid for composite widgets with a `grid` role, where the composite item element would automatically be given `role="gridcell"`. This is no longer the case, and you're now required to manually pass `role="gridcell"` to the composite item element if you're rendering a container with `role="grid"`.

Before:

```jsx
<SelectPopover role="grid">
  <SelectRow> {/* Automatically gets role="row" */}
    <SelectItem> {/* Automatically gets role="gridcell" */}
```

After:

```jsx
<SelectPopover role="grid">
  <SelectRow> {/* Still gets role="row" */}
    <SelectItem role="gridcell">
```

This change is due to the possibility of rendering a composite item element with a different role as a child of a static `div` with `role="gridcell"`, which is a valid and frequently used practice when using the `grid` role. As a result, you no longer have to manually adjust the `role` prop on the composite item:

```jsx
<SelectPopover role="grid">
  <SelectRow>
    <div role="gridcell">
      <SelectItem render={<button />}>
```

Previously, you had to explicitly pass `role="button"` to the [`SelectItem`](https://ariakit.org/reference/select-item) component above, otherwise it would automatically receive `role="gridcell"`, leading to an invalid accessibility tree.

### Radio types have improved

**BREAKING** if you're using TypeScript with the [`onChange`](https://ariakit.org/reference/radio#onchange) prop on [`Radio`](https://ariakit.org/reference/radio), [`FormRadio`](https://ariakit.org/reference/form-radio), or [`MenuItemRadio`](https://ariakit.org/reference/menu-item-radio).

The [`onChange`](https://ariakit.org/reference/radio#onchange) callback argument type has changed from `React.SyntheticEvent` to `React.ChangeEvent`.

Before:

```tsx
<Radio onChange={(event: React.SyntheticEvent) => {}} />
```

After:

```tsx
<Radio onChange={(event: React.ChangeEvent) => {}} />
```

### Public data attributes have now boolean values

**BREAKING** if you're depending on [data attributes](https://ariakit.org/guide/styling#data-active) to carry an empty string (`""`) value.

In previous versions, data attributes such as [`data-active`](https://ariakit.org/guide/styling#data-active), [`data-active-item`](https://ariakit.org/guide/styling#data-active-item), [`data-enter`](https://ariakit.org/guide/styling#data-enter), [`data-leave`](https://ariakit.org/guide/styling#data-leave), and [`data-focus-visible`](https://ariakit.org/guide/styling#data-focus-visible) would carry an empty string (`""`) value when active, and `undefined` when inactive. Now, they have a `true` value when active, but remain `undefined` when inactive.

Their use as CSS selectors remains unchanged. You should continue to select them with the attribute selector with no value (e.g., `[data-enter]`). However, if you're employing them in different ways or have snapshot tests that depend on their value, you might need to update your code.

### Removed deprecated features

**BREAKING** if you haven't addressed the deprecation warnings from previous releases.

This version eliminates features that were deprecated in previous releases: the `backdropProps` and `as` props, as well as the ability to use a render function for the `children` prop across all components.

Before:

```jsx
<Dialog backdropProps={{ className: "backdrop" }} />
<Combobox as="textarea" />
<Combobox>
  {(props) => <textarea {...props} />}
</Combobox>
```

After:

```jsx
<Dialog backdrop={<div className="backdrop" />} />
<Combobox render={<textarea />} />
<Combobox render={(props) => <textarea {...props} />} />
```

You can learn more about these new features in the [Composition guide](https://ariakit.org/guide/composition).

### Other updates

- Deprecated `MenuBar` in favor of [Menubar](https://ariakit.org/components/menubar) components.
- The `type` prop on [Tooltip](https://ariakit.org/components/tooltip) has been deprecated. See [Tooltip anchors must have accessible names](https://ariakit.org/components/tooltip#tooltip-anchors-must-have-accessible-names).
- Removed the ancestors of open, nested modals from the accessibility tree.
- Tooltips no longer use `aria-describedby` to associate the tooltip content with the anchor.
- Added new [`disclosure`](https://ariakit.org/reference/use-disclosure-store#disclosure-1) property to disclosure stores.
- Updated dependencies: `@ariakit/react-core@0.4.0`

---

[Previous versions](https://github.com/ariakit/ariakit/blob/main/packages/ariakit-react/CHANGELOG-0314.md)
