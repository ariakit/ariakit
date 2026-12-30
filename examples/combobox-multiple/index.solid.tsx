import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createDeferred, createMemo, createSignal, For } from "solid-js";
import list from "./list.ts";
import "./style.css";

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
        class="popover"
        aria-busy={searchValue() !== deferredValue() ? "true" : "false"}
      >
        <For each={matches()}>
          {(value) => (
            <Ariakit.ComboboxItem
              value={value}
              focusOnHover
              class="combobox-item"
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
