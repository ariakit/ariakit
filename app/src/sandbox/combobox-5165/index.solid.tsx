import * as Ariakit from "@ariakit/solid";
import { createEffect, createMemo, createSignal, For } from "solid-js";

const allItems = Array.from(
  { length: 100 },
  (_, i) => `Option ${String.fromCharCode(65 + (i % 26))}${Math.floor(i / 26)}`,
);

const PAGE_SIZE = 20;

function InfiniteCombobox() {
  const [searchValue, setSearchValue] = createSignal("");
  const [selectedValues, setSelectedValues] = createSignal<string[]>([]);
  const [visibleCount, setVisibleCount] = createSignal(PAGE_SIZE);

  const matches = createMemo(() => {
    if (!searchValue()) {
      return allItems;
    }

    return allItems.filter((item) =>
      item.toLowerCase().includes(searchValue().toLowerCase()),
    );
  });

  const visibleItems = createMemo(() => matches().slice(0, visibleCount()));

  const hasMore = () => visibleCount() < matches().length;

  const handleScroll = (event: Event & { currentTarget: HTMLElement }) => {
    if (!hasMore()) return;
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 100) {
      setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, matches().length));
    }
  };

  return (
    <Ariakit.ComboboxProvider
      defaultOpen
      selectedValue={selectedValues()}
      setSelectedValue={setSelectedValues}
      setValue={(value) => {
        setSearchValue(value);
        setVisibleCount(PAGE_SIZE);
      }}
    >
      <Ariakit.ComboboxLabel>Items</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoFocus placeholder="Search items..." />
      <Ariakit.ComboboxPopover
        onScroll={handleScroll}
        sameWidth
        gutter={4}
        style={{ "max-height": "300px", overflow: "auto" }}
      >
        <For each={visibleItems()}>
          {(value) => (
            <Ariakit.ComboboxItem value={value}>
              <Ariakit.ComboboxItemCheck />
              {value}
            </Ariakit.ComboboxItem>
          )}
        </For>
        {hasMore() && <div>Scroll for more...</div>}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

// ArrowUp opens this list at its last item. Loading more items also moves to
// the last item. The sort then moves that item while the focus stays on the
// input.
function SortableCombobox() {
  const combobox = Ariakit.createComboboxStore({ defaultSelectedValue: [] });
  const [loaded, setLoaded] = createSignal(false);
  const [descending, setDescending] = createSignal(false);
  const loadedItems = createMemo(() =>
    allItems.slice(0, loaded() ? PAGE_SIZE * 2 : PAGE_SIZE),
  );
  const items = createMemo(() =>
    descending() ? loadedItems().slice().reverse() : loadedItems(),
  );
  const renderedItems = Ariakit.useStoreState(combobox, "renderedItems");

  const loadedId = createMemo(() => {
    if (!loaded()) return;
    const lastValue = loadedItems().at(-1);
    return renderedItems().find((item) => item.value === lastValue)?.id;
  });

  createEffect(loadedId, (id) => {
    if (id) {
      combobox.move(id);
    }
  });

  return (
    <Ariakit.ComboboxProvider store={combobox}>
      <Ariakit.ComboboxLabel>Sortable items</Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp") return;
          if (combobox.getState().open) return;

          event.preventDefault();
          combobox.show();
          combobox.move(combobox.last());
        }}
      />
      <Ariakit.ComboboxPopover
        sameWidth
        gutter={4}
        // The browser would otherwise follow the moved item by itself.
        style={{
          "max-height": "300px",
          overflow: "auto",
          "overflow-anchor": "none",
        }}
      >
        <div
          style={{ position: "sticky", top: "0" }}
          onMouseDown={(event) => event.preventDefault()}
        >
          <button type="button" onClick={() => setLoaded(true)}>
            Load more items
          </button>
          <button type="button" onClick={() => setDescending(!descending())}>
            Reverse order
          </button>
        </div>
        <For each={items()}>
          {(value) => <Ariakit.ComboboxItem value={value} />}
        </For>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <>
      <InfiniteCombobox />
      <SortableCombobox />
    </>
  );
}
