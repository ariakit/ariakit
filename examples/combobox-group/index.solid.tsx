import groupBy from "lodash-es/groupBy.js";
import { matchSorter } from "match-sorter";
import { createDeferred, createMemo, createSignal, For } from "solid-js";
import {
  Combobox,
  ComboboxGroup,
  ComboboxItem,
  ComboboxSeparator,
} from "./combobox.solid.tsx";
import food from "./food.ts";
import "./style.css";

export default function Example() {
  const [value, setValue] = createSignal("");
  const deferredValue = createDeferred(value);

  const matches = createMemo(() => {
    const items = matchSorter(food, deferredValue(), { keys: ["name"] });
    return Object.entries(groupBy(items, "type"));
  });

  return (
    <label class="label">
      Your favorite food
      <Combobox
        autoSelect
        autoComplete="both"
        placeholder="e.g., Apple"
        value={value()}
        onChange={setValue}
      >
        <For
          each={matches()}
          keyed={([type]) => type}
          fallback={<div class="no-results">No results found</div>}
        >
          {(group, i) => (
            <>
              <ComboboxGroup label={group()[0]}>
                <For each={group()[1]}>
                  {(item) => <ComboboxItem value={item.name} />}
                </For>
              </ComboboxGroup>
              {i() < matches().length - 1 && <ComboboxSeparator />}
            </>
          )}
        </For>
      </Combobox>
    </label>
  );
}
