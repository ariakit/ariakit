---
"@ariakit/react-components": patch
---

Fewer item renders in `CollectionRenderer`

`CollectionRenderer` now calls its `children` function only when the `items` array, the range of visible items, their positions or sizes, or the function itself changes. Before, it called the function for every visible item each time it rendered. In Chrome benchmarks, scrolling 200 nested renderers takes 50% less script time, and moving to far items in a combobox with 10,000 grouped items takes 16% less. This applies to all components built on `CollectionRenderer`: `CompositeRenderer`, `ComboboxRenderer`, and `SelectRenderer`.

These components also no longer stop with "Maximum update depth exceeded" when they measure items that have an inline `ref` function.

If the items read a value that React doesn't track, such as a ref or `store.getState()`, they may not show its latest value anymore. The `children` function also can't call Hooks or read a context. Do this in a component that it returns. For example, this component highlights the active item:

```tsx
function Item({ item }) {
  const combobox = useComboboxContext();
  // Not combobox.getState().activeId === item.id
  const isActive = useStoreState(
    combobox,
    (state) => state?.activeId === item.id,
  );
  return (
    <ComboboxItem {...item}>
      {isActive ? <b>{item.value}</b> : item.value}
    </ComboboxItem>
  );
}

<ComboboxRenderer items={items}>
  {(item) => <Item key={item.id} item={item} />}
</ComboboxRenderer>;
```
