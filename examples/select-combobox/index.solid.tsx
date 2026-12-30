import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { For, createMemo, createSignal } from "solid-js";
import list from "./list.ts";
import "./style.css";

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");

  const matches = createMemo(() => {
    return matchSorter(list, searchValue(), {
      baseSort: (a, b) => (a.index < b.index ? -1 : 1),
    });
  });

  return (
    <div class="wrapper">
      <Ariakit.ComboboxProvider
        defaultSelectedValue="Apple"
        resetValueOnHide
        setValue={setSearchValue}
      >
        <Ariakit.ComboboxSelectLabel>
          Favorite fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect class="button" />
        <Ariakit.ComboboxPopover gutter={4} sameWidth class="popover">
          <div class="combobox-wrapper">
            <Ariakit.ComboboxInput
              autoSelect
              aria-label="Search fruits"
              placeholder="Search..."
              class="combobox"
            />
          </div>
          <Ariakit.ComboboxList>
            <For each={matches()}>
              {(value) => (
                <Ariakit.ComboboxItem value={value} class="select-item" />
              )}
            </For>
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}
