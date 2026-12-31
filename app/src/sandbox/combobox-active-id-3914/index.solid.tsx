import * as Ariakit from "@ariakit/solid";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import { matchSorter } from "match-sorter";
import { createMemo, createSignal, For } from "solid-js";
import { countries } from "./countries.ts";
import "./style.css";

// Both fixtures stay mounted, and a hidden popover keeps its options in the
// DOM, so the ids must be unique across fixtures. Otherwise one combobox's
// `aria-activedescendant` resolves to an option inside the other one.
function getItemId(prefix: string, country: string) {
  return `${prefix}-${country.toLowerCase().replace(/[^a-z]+/g, "-")}`;
}

const defaultItems = countries.map((country) => ({
  id: getItemId("virtual-item", country),
  value: country,
}));

/**
 * Plain combobox list. Both fixtures control `activeId` so they can render
 * details about the highlighted country next to the list.
 */
function ListCombobox() {
  const [searchValue, setSearchValue] = createSignal("");
  const [activeId, setActiveId] = createSignal<string | null | undefined>(null);

  const matches = createMemo(() => matchSorter(countries, searchValue()));

  const activeCountry = () =>
    matches().find((country) => getItemId("list-item", country) === activeId());

  return (
    <div class="wrapper">
      <Ariakit.ComboboxProvider
        value={searchValue()}
        setValue={setSearchValue}
        activeId={activeId()}
        setActiveId={setActiveId}
      >
        <Ariakit.ComboboxLabel>Country</Ariakit.ComboboxLabel>
        <Ariakit.Combobox
          autoSelect
          placeholder="e.g., Andorra"
          class="combobox"
        />
        <output aria-label="Active country">{activeCountry() ?? "None"}</output>
        <Ariakit.ComboboxPopover gutter={8} sameWidth class="popover">
          <For each={matches()}>
            {(country) => (
              <Ariakit.ComboboxItem
                id={getItemId("list-item", country)}
                value={country}
                class="combobox-item"
              />
            )}
          </For>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}

/**
 * Virtualized select with combobox, matching the composition in the bug report.
 * The virtualizer mounts and unmounts items from its own layout effect, so it
 * exercises a different registration order than the plain list above.
 */
function VirtualizedCombobox() {
  const [searchValue, setSearchValue] = createSignal("");
  const [activeId, setActiveId] = createSignal<string | null | undefined>(null);

  const combobox = Ariakit.createComboboxStore({
    defaultItems,
    defaultSelectedValue: "",
    resetValueOnHide: true,
    get value() {
      return searchValue();
    },
    setValue: setSearchValue,
    get activeId() {
      return activeId();
    },
    setActiveId,
  });

  const selectedValue = Ariakit.useStoreState(combobox, "selectedValue");

  const matches = createMemo(() =>
    matchSorter(defaultItems, searchValue(), { keys: ["value"] }),
  );

  const activeCountry = () =>
    matches().find((item) => item.id === activeId())?.value;

  return (
    <div class="wrapper">
      <Ariakit.ComboboxSelectLabel store={combobox}>
        Virtualized country
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox} class="button">
        <span class="select-value">
          {selectedValue() || "Select a country"}
        </span>
        <Ariakit.ComboboxSelectArrow />
      </Ariakit.ComboboxSelect>
      <output aria-label="Active virtualized country">
        {activeCountry() ?? "None"}
      </output>
      <Ariakit.ComboboxPopover
        store={combobox}
        gutter={4}
        sameWidth
        class="popover"
      >
        <div class="combobox-wrapper">
          <Ariakit.ComboboxInput
            store={combobox}
            autoSelect
            aria-label="Search virtualized countries"
            placeholder="Search..."
            class="combobox"
          />
        </div>
        <Ariakit.ComboboxList store={combobox}>
          <ComboboxRenderer store={combobox} items={matches()} itemSize={40}>
            {(item) => <Ariakit.ComboboxItem {...item} class="combobox-item" />}
          </ComboboxRenderer>
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </div>
  );
}

export default function Example() {
  return (
    <main>
      <ListCombobox />
      <VirtualizedCombobox />
    </main>
  );
}
