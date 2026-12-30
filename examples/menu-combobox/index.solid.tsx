import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createSignal, createMemo, For } from "solid-js";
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
    <Ariakit.ComboboxProvider resetValueOnHide setValue={setSearchValue}>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton class="button">
          Add block
          <Ariakit.MenuButtonArrow />
        </Ariakit.MenuButton>
        <Ariakit.Menu class="menu">
          <Ariakit.MenuArrow />
          <Ariakit.Combobox
            autoSelect
            placeholder="Search..."
            class="combobox"
          />
          <Ariakit.ComboboxList class="combobox-list">
            <For each={matches()}>
              {(value) => (
                <Ariakit.ComboboxItem
                  value={value}
                  focusOnHover
                  setValueOnClick={false}
                  class="menu-item"
                />
              )}
            </For>
          </Ariakit.ComboboxList>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </Ariakit.ComboboxProvider>
  );
}
