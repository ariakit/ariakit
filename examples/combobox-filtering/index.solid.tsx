import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createMemo, createSignal, For } from "solid-js";
import list from "./list.ts";
import "./style.css";

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");
  const matches = createMemo(() => matchSorter(list, searchValue()));
  return (
    <Ariakit.ComboboxProvider setValue={setSearchValue}>
      <Ariakit.ComboboxLabel class="label">
        Your favorite food
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox placeholder="e.g., Apple" class="combobox" />
      <Ariakit.ComboboxPopover gutter={8} sameWidth class="popover">
        {matches().length ? (
          <For each={matches()}>
            {(value) => (
              <Ariakit.ComboboxItem value={value} class="combobox-item" />
            )}
          </For>
        ) : (
          <div class="no-results">No results found</div>
        )}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
