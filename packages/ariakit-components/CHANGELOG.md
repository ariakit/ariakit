# @ariakit/components

## 0.1.19

- Updated dependencies: `@ariakit/utils@0.2.6`, `@ariakit/store@0.1.15`

## 0.1.18

- Fixed [`Combobox`](https://ariakit.com/reference/combobox) with inline autocompletion keeping the previous text when the [`value`](https://ariakit.com/reference/combobox-item#value) of the active [`ComboboxItem`](https://ariakit.com/reference/combobox-item) changes.
- Fixed [`Composite`](https://ariakit.com/reference/composite) losing the active item when the `id` of that item changes. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox), [`Menu`](https://ariakit.com/reference/menu), and [`Toolbar`](https://ariakit.com/reference/toolbar). Thanks to [@mayank99](https://github.com/mayank99) and [@Pablo-aps](https://github.com/Pablo-aps).
- Updated dependencies: `@ariakit/store@0.1.14`, `@ariakit/utils@0.2.5`

## 0.1.17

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

### Popovers keep the anchor that you set

A [`Popover`](https://ariakit.com/reference/popover) no longer opens next to another element instead of its anchor in these cases:

- [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) receives the element that is already the anchor, such as the [`Combobox`](https://ariakit.com/reference/combobox) input. The popover now keeps it until the function receives `null`.
- [`PopoverProvider`](https://ariakit.com/reference/popover-provider) receives the [`store`](https://ariakit.com/reference/popover-provider#store) prop, and [`setAnchorElement`](https://ariakit.com/reference/use-popover-store#setanchorelement) is passed as a `ref`.
- [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider) receives the [`store`](https://ariakit.com/reference/combobox-provider#store) prop, and you use [`ComboboxAnchor`](https://ariakit.com/reference/combobox-anchor) with [`ComboboxSelect`](https://ariakit.com/reference/combobox-select).

This applies to all components built on [`Popover`](https://ariakit.com/reference/popover), such as [`Menu`](https://ariakit.com/reference/menu) and [`SelectPopover`](https://ariakit.com/reference/select-popover).

### Other updates

- Fixed items staying in the store after they unmount when only some items of a [`Composite`](https://ariakit.com/reference/composite) receive the [`store`](https://ariakit.com/reference/composite-item#store) prop, which could make the arrow keys or [`autoSelect`](https://ariakit.com/reference/combobox#autoselect) move to an item that is no longer on the page. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox) and [`Toolbar`](https://ariakit.com/reference/toolbar).
- Fixed [`Form`](https://ariakit.com/reference/form) submitting a rejected value when another validation starts before [`submit`](https://ariakit.com/reference/use-form-store#submit) reads the errors.
- Fixed [`removeValue`](https://ariakit.com/reference/use-form-store#removevalue) adding a `null` item when the index is outside the array. Thanks to [@khawajaacode](https://github.com/khawajaacode).
- Updated dependencies: `@ariakit/store@0.1.13`, `@ariakit/utils@0.2.4`

## 0.1.16

### Form store pending states with overlapping calls

The `validating` and `submitting` states of form stores now stay `true` until every overlapping [`validate`](https://ariakit.com/reference/use-form-store#validate) or [`submit`](https://ariakit.com/reference/use-form-store#submit) call finishes. This also applies after [`reset`](https://ariakit.com/reference/use-form-store#reset) and across stores composed through the `store` option. Before, the first call to finish set the state to `false`.

Callbacks passed to [`onValidate`](https://ariakit.com/reference/use-form-store#onvalidate) and [`onSubmit`](https://ariakit.com/reference/use-form-store#onsubmit) must settle. If a callback cancels a previous call, resolve the previous promise instead of leaving it pending. Otherwise, the form stays in a pending state.

### Other updates

- Fixed collection stores keeping the previous order of `renderedItems` when item elements move in the DOM without registering again. This applies to all stores built on the collection store, such as the composite, combobox, and select stores.
- Updated dependencies: `@ariakit/utils@0.2.3`, `@ariakit/store@0.1.12`

## 0.1.15

- Updated dependencies: `@ariakit/utils@0.2.2`, `@ariakit/store@0.1.11`

## 0.1.14

- Fixed disclosure stores setting the [`open`](https://ariakit.com/reference/use-disclosure-store#open) state to `false` before a framework `Dialog` could prevent a close requested through [`hide`](https://ariakit.com/reference/use-disclosure-store#hide), [`setOpen`](https://ariakit.com/reference/use-disclosure-store#setopen-1), or [`toggle`](https://ariakit.com/reference/use-disclosure-store#toggle), including requests from stores linked through the [`popover`](https://ariakit.com/reference/use-popover-store#popover), [`combobox`](https://ariakit.com/reference/use-menu-store#combobox), or [`disclosure`](https://ariakit.com/reference/use-disclosure-store#disclosure) options. This applies to all stores built on the disclosure store, such as the dialog, combobox, and menu stores.

## 0.1.13

### Shared HTML element list

The `elements` array is available from `@ariakit/components/role/role`. It contains the element names used by the React and Solid `Role` helpers, with a readonly tuple type that preserves each tag name.

```ts
import { elements } from "@ariakit/components/role/role";

type RoleElement = (typeof elements)[number];
```

### Menu placement in vertical menubars

`createMenuStore` now places a menu beside the items of a vertical [`menubar`](https://ariakit.com/reference/menu-provider#menubar) store, as it already did for a vertical [`parent`](https://ariakit.com/reference/menu-provider#parent) menu. The parent orientation no longer overwrites an explicit [`placement`](https://ariakit.com/reference/menu-provider#placement) while the store initializes.

```ts
const menubar = createMenubarStore({ orientation: "vertical" });
const menu = createMenuStore({ menubar });
// menu.getState().placement === "right-start"
```

The orientation is read once, when the store is created. A menu whose store is linked to another [`store`](https://ariakit.com/reference/menu-provider#store) created outside its parent menu or menubar keeps that store's placement. Earlier versions kept a menu with a parent menu in sync in both cases. A menubar or parent menu that turns vertical afterwards leaves its menus at `bottom-start`, with no arrow key that opens them, so write the placement alongside the orientation change:

```ts
const menubar = createMenubarStore({ orientation: "horizontal" });
const menu = createMenuStore({ menubar });

menubar.setState("orientation", "vertical");
menu.setState("placement", "right-start");
```

A menu that receives a [`combobox`](https://ariakit.com/reference/menu-provider#combobox) store now keeps its own placement instead of the one that store holds.

### Other updates

- Updated dependencies: `@ariakit/utils@0.2.1`, `@ariakit/store@0.1.10`

## 0.1.12

- Fixed collection stores delaying their rendered items until the next animation frame. Thanks to [@ItaiYosephi](https://github.com/ItaiYosephi).

## 0.1.11

- Fixed the tab store leaving DOM focus on the previously selected tab when the selected tab changes while a tab holds focus and the document contains a form named `activeElement`.
- Updated dependencies: `@ariakit/utils@0.2.0`, `@ariakit/store@0.1.9`

## 0.1.10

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

### Other updates

- Fixed composite widgets scrolling the page while their popup was still being positioned, which affects [`Combobox`](https://ariakit.com/reference/combobox), [`Select`](https://ariakit.com/reference/select) and [`Menu`](https://ariakit.com/reference/menu). The page still moves when that is the only way to bring the item into view, such as a popup taller than the viewport.
- Updated dependencies: `@ariakit/utils@0.1.6`, `@ariakit/store@0.1.8`

## 0.1.9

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

### Other updates

- Fixed [`PopoverDisclosure`](https://ariakit.com/reference/popover-disclosure) so it no longer overrides a separate [`PopoverAnchor`](https://ariakit.com/reference/popover-anchor) as the popover positioning anchor. Thanks to [@bengry](https://github.com/bengry).

## 0.1.8

### Custom typeahead text for composite items

The new [`typeaheadText`](https://ariakit.com/reference/composite-item#typeaheadtext) prop lets [`CompositeItem`](https://ariakit.com/reference/composite-item) use an explicit label for typeahead matching when its rendered content starts with an emoji or other decoration.

```tsx
<SelectItem typeaheadText="Canada" value="Canada">
  <span aria-hidden>🇨🇦</span> Canada
</SelectItem>
```

Set [`typeaheadText`](https://ariakit.com/reference/composite-item#typeaheadtext) to an empty string to exclude an item from typeahead matching. The prop is also available on these components exported by `@ariakit/react` and built on [`CompositeItem`](https://ariakit.com/reference/composite-item): [`ComboboxItem`](https://ariakit.com/reference/combobox-item), [`FormRadio`](https://ariakit.com/reference/form-radio), [`MenuItem`](https://ariakit.com/reference/menu-item), [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox), [`MenuItemRadio`](https://ariakit.com/reference/menu-item-radio), [`Radio`](https://ariakit.com/reference/radio), [`SelectItem`](https://ariakit.com/reference/select-item), [`Tab`](https://ariakit.com/reference/tab), [`ToolbarContainer`](https://ariakit.com/reference/toolbar-container), [`ToolbarInput`](https://ariakit.com/reference/toolbar-input), and [`ToolbarItem`](https://ariakit.com/reference/toolbar-item).

Thanks to [@Dremora](https://github.com/Dremora) for reporting the issue and providing the reproduction, and [@georgekaran](https://github.com/georgekaran) for the investigation and implementation work that informed this solution.

### Other updates

- Fixed collection store [`item`](https://ariakit.com/reference/use-collection-store#item) lookups to resolve controlled items added after store creation when no live item is registered. This allows [`Select`](https://ariakit.com/reference/select) typeahead to update its value while options are unmounted. Thanks to [@georgekaran](https://github.com/georgekaran).
- Updated dependencies: `@ariakit/utils@0.1.5`, `@ariakit/store@0.1.7`

## 0.1.7

- Fixed published packages omitting their build output. Thanks to [@shahednasser](https://github.com/shahednasser).
- Updated dependencies: `@ariakit/store@0.1.6`

## 0.1.6

- Improved store performance across targeted benchmarks, reaching up to 49× the previous throughput.
- Updated dependencies: `@ariakit/store@0.1.5`

## 0.1.5

- Improved the performance of the composite store's [`next`](https://ariakit.com/reference/use-composite-store#next), [`previous`](https://ariakit.com/reference/use-composite-store#previous), [`up`](https://ariakit.com/reference/use-composite-store#up), and [`down`](https://ariakit.com/reference/use-composite-store#down) functions, which now scan the rendered items without copying arrays in the most common cases.
- Fixed [`Tab`](https://ariakit.com/reference/tab) not becoming the active item on the first [`setSelectedId`](https://ariakit.com/reference/use-tab-store#setselectedid-1) call after a [`SelectPopover`](https://ariakit.com/reference/select-popover) or [`ComboboxPopover`](https://ariakit.com/reference/combobox-popover) containing the tabs opens or toggles.

## 0.1.4

This version improves form store behavior by making generated field name paths more resilient to symbol probes and keeping form submission and validation from stalling in background tabs.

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

- Fixed [`useFormStore`](https://ariakit.com/reference/use-form-store) to ignore `__proto__` and `constructor` path segments in field names, preventing form state objects from being corrupted through prototype replacement.
- Improved public JSDoc comments for component and store options.
- Fixed menubar and menu bar stores to reflect navigation updates immediately before initialization.
- Updated dependencies: `@ariakit/utils@0.1.4`, `@ariakit/store@0.1.4`

## 0.1.3

- Added an associated panel lookup to [`useTabStore`](https://ariakit.com/reference/use-tab-store), improving [`Tab`](https://ariakit.com/reference/tab) performance when resolving controlled panels.
- Fixed [`useFormStore`](https://ariakit.com/reference/use-form-store) nested value updates so path segments like `-1`, `Infinity`, and `NaN` are treated as object keys instead of array indexes.
- Updated dependencies: `@ariakit/utils@0.1.3`, `@ariakit/store@0.1.3`

## 0.1.2

- Documented that [`removeValue`](https://ariakit.com/reference/use-form-store#removevalue) preserves array length by replacing removed items with `null`.
- Fixed runtime `process.env.NODE_ENV` checks in published package output, including test-only behavior and development warnings.
- Fixed [`Tab`](https://ariakit.com/reference/tab) to move focus to the selected tab after a controlled [`selectedId`](https://ariakit.com/reference/tab-provider#selectedid) update while a tab has DOM focus.
- Updated dependencies: `@ariakit/store@0.1.2`, `@ariakit/utils@0.1.2`

## 0.1.1

- Release artifacts now include npm trusted publishing provenance.
- Updated dependencies: `@ariakit/utils@0.1.1`, `@ariakit/store@0.1.1`

## 0.1.0

### Added component packages

The internal component packages are now available under these names:

- `@ariakit/components`
- `@ariakit/react-components`
- `@ariakit/solid-components`

### Other updates

- Updated dependencies: `@ariakit/utils@0.1.0`, `@ariakit/store@0.1.0`

## 0.0.0

Initial release.
