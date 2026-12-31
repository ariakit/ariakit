import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createDeferred, createMemo, createSignal, For } from "solid-js";
import list from "./list.ts";

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");
  const [selectedValues, setSelectedValues] = createSignal(["Bacon"]);

  const deferredValue = createDeferred(searchValue);
  const matches = createMemo(() => matchSorter(list, deferredValue()));

  return (
    <Ariakit.ComboboxProvider
      selectedValue={selectedValues()}
      setSelectedValue={setSelectedValues}
      setValue={setSearchValue}
    >
      <Ariakit.ComboboxLabel class="label">
        Your favorite food
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox placeholder="e.g., Apple, Burger" class="combobox" />
      <Ariakit.ComboboxPopover
        sameWidth
        gutter={8}
        class="relative z-50 flex max-h-[min(var(--popover-available-height,300px),300px)] flex-col overflow-auto overscroll-contain rounded-lg border border-solid border-gray-250 bg-white p-2 text-black shadow-lg outline-none aria-busy:[--item-opacity:0.5] dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:shadow-lg-dark"
        aria-busy={searchValue() !== deferredValue() ? "true" : "false"}
      >
        <For each={matches()}>
          {(value) => (
            <Ariakit.ComboboxItem
              value={value}
              focusOnHover
              class="flex cursor-default scroll-m-2 items-center gap-2 rounded p-2 opacity-(--item-opacity,1) outline-none transition-opacity hover:bg-blue-200/40 data-active-item:bg-blue-600 data-active-item:text-white dark:hover:bg-blue-600/25 dark:data-active-item:bg-blue-600"
            >
              <Ariakit.ComboboxItemCheck />
              {value}
            </Ariakit.ComboboxItem>
          )}
        </For>
        {!matches().length && <div class="no-results">No results found</div>}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
