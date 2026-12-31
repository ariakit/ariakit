import * as Ariakit from "@ariakit/solid";
import { createSignal, For } from "solid-js";

const PAGE_SIZE = 5;
const TOTAL_ITEMS = 50;
const PAGE_COUNT = TOTAL_ITEMS / PAGE_SIZE;

const allItems = Array.from(
  { length: TOTAL_ITEMS },
  (_, index) => `Item ${index + 1}`,
);

function getPageItems(pageNumber: number) {
  const start = (pageNumber - 1) * PAGE_SIZE;
  return allItems.slice(start, start + PAGE_SIZE);
}

export default function Example() {
  const composite = Ariakit.createCompositeStore();
  const [pageInput, setPageInput] = createSignal("1");
  const [items, setItems] = createSignal(getPageItems(1));
  // NaN while the field is empty (a transient state when the user clears the
  // field to type another page number)
  const page = () => Number.parseInt(pageInput(), 10);
  return (
    <div class="flex flex-col items-start gap-3">
      <label class="flex items-center gap-2">
        Page
        <input
          type="number"
          min={1}
          max={PAGE_COUNT}
          value={pageInput()}
          class="w-16 rounded border border-gray-400 px-2 py-1"
          onInput={(event) => {
            const { value } = event.currentTarget;
            setPageInput(value);
            const nextPage = Number.parseInt(value, 10);
            if (nextPage >= 1 && nextPage <= PAGE_COUNT) {
              setItems(getPageItems(nextPage));
            }
          }}
        />
      </label>
      <Ariakit.Composite store={composite} role="listbox" aria-label="Results">
        <For each={items()}>
          {(item, index) => (
            <Ariakit.CompositeItem
              role="option"
              aria-setsize={TOTAL_ITEMS}
              aria-posinset={(page() - 1) * PAGE_SIZE + index() + 1}
            >
              {item}
            </Ariakit.CompositeItem>
          )}
        </For>
      </Ariakit.Composite>
    </div>
  );
}
