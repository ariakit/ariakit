import * as Ariakit from "@ariakit/react";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const allItems = Array.from(
  { length: 100 },
  (_, i) => `Option ${String.fromCharCode(65 + (i % 26))}${Math.floor(i / 26)}`,
);

const PAGE_SIZE = 20;

function InfiniteCombobox() {
  const [searchValue, setSearchValue] = useState("");
  const [selectedValues, setSelectedValues] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const listRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    if (!searchValue) return allItems;
    return allItems.filter((item) =>
      item.toLowerCase().includes(searchValue.toLowerCase()),
    );
  }, [searchValue]);

  const visibleItems = useMemo(
    () => matches.slice(0, visibleCount),
    [matches, visibleCount],
  );

  const hasMore = visibleCount < matches.length;

  const handleScroll = useCallback(() => {
    if (!listRef.current || !hasMore) return;
    const { scrollTop, scrollHeight, clientHeight } = listRef.current;
    if (scrollHeight - scrollTop - clientHeight < 100) {
      setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, matches.length));
    }
  }, [hasMore, matches.length]);

  return (
    <Ariakit.ComboboxProvider
      defaultOpen
      selectedValue={selectedValues}
      setSelectedValue={setSelectedValues}
      setValue={(value) => {
        startTransition(() => {
          setSearchValue(value);
          setVisibleCount(PAGE_SIZE);
        });
      }}
    >
      <Ariakit.ComboboxLabel>Items</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoFocus placeholder="Search items..." />
      <Ariakit.ComboboxPopover
        ref={listRef}
        onScroll={handleScroll}
        sameWidth
        gutter={4}
        style={{ maxHeight: 300, overflow: "auto" }}
      >
        {visibleItems.map((value) => (
          <Ariakit.ComboboxItem key={value} value={value}>
            <Ariakit.ComboboxItemCheck />
            {value}
          </Ariakit.ComboboxItem>
        ))}
        {hasMore && <div>Scroll for more...</div>}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

// ArrowUp opens this list at its last item. Loading more items also moves to
// the last item. The sort then moves that item while the focus stays on the
// input.
function SortableCombobox() {
  const combobox = Ariakit.useComboboxStore({ defaultSelectedValue: [] });
  const [loaded, setLoaded] = useState(false);
  const [descending, setDescending] = useState(false);
  const items = allItems.slice(0, loaded ? PAGE_SIZE * 2 : PAGE_SIZE);
  const lastValue = items.at(-1);
  if (descending) {
    items.reverse();
  }

  const renderedItems = Ariakit.useStoreState(combobox, "renderedItems");
  const loadedItem = loaded
    ? renderedItems.find((item) => item.value === lastValue)
    : null;
  const loadedId = loadedItem?.id;

  useEffect(() => {
    if (!loadedId) return;
    combobox.move(loadedId);
  }, [combobox, loadedId]);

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
        style={{ maxHeight: 300, overflow: "auto", overflowAnchor: "none" }}
      >
        <div
          style={{ position: "sticky", top: 0 }}
          onMouseDown={(event) => event.preventDefault()}
        >
          <button type="button" onClick={() => setLoaded(true)}>
            Load more items
          </button>
          <button type="button" onClick={() => setDescending(!descending)}>
            Reverse order
          </button>
        </div>
        {items.map((value) => (
          <Ariakit.ComboboxItem key={value} value={value} />
        ))}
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
