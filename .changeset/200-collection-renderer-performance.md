---
"@ariakit/react-components": patch
---

Faster scrolling and measuring in `CollectionRenderer`

`CollectionRenderer` now renders its items less often, and needs less time to measure items without an `itemSize`. In Chrome benchmarks that compare all the changes in this version with the previous one, scrolling 200 nested renderers takes about half the script time, and scrolling a list of 10,000 measured items takes about a third less script and rendering time. This applies to all components built on `CollectionRenderer`: `CompositeRenderer`, `ComboboxRenderer`, and `SelectRenderer`.

- **Fewer item renders.** `CollectionRenderer` calls its `children` function only when the `items` array, the range of visible items, their positions or sizes, or the function itself changes. Before, it called the function for every visible item each time it rendered. In the benchmarks, moving to far items in a combobox with 10,000 grouped items takes about a quarter less script time.

- **Faster measuring.** Items without an `itemSize` take less time to measure, so a list responds sooner when they change their size. In the benchmarks, resizing the visible items of a list with 10,000 items takes about 40% less script and rendering time.

- **Inline `ref` functions.** These components no longer stop with "Maximum update depth exceeded" when they measure items that have an inline `ref` function.

Updates that change every item can take longer. In a benchmark that updates 200 nested renderers 20 times, they take 6% to 17% more script and rendering time.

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
