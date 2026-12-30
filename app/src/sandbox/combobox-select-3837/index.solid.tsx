import * as Ariakit from "@ariakit/solid";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import { createMemo, createSignal, omit } from "solid-js";
import { countries } from "./countries.ts";
import "./style.css";

function getItem(country: string) {
  return {
    id: `item-${country.toLowerCase().replace(/[^a-z]+/g, "-")}`,
    value: country,
  };
}

const defaultItems = countries.map(getItem);

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");

  const combobox = Ariakit.createComboboxStore({
    defaultItems,
    defaultSelectedValue: "",
    resetValueOnHide: true,
    get value() {
      return searchValue();
    },
    setValue: setSearchValue,
  });
  const selectedValue = Ariakit.useStoreState(combobox, "selectedValue");

  const matches = createMemo(() => {
    const query = searchValue().toLowerCase();
    const filtered = defaultItems.filter((item) =>
      item.value.toLowerCase().includes(query),
    );
    return filtered;
  });

  return (
    <div class="wrapper">
      <Ariakit.ComboboxSelectLabel store={combobox}>
        Country
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox} class="button">
        <span class="select-value">
          {selectedValue() || "Select a country"}
        </span>
        <Ariakit.ComboboxSelectArrow />
      </Ariakit.ComboboxSelect>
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
            aria-label="Search countries"
            placeholder="Search..."
            class="combobox"
          />
        </div>
        <Ariakit.ComboboxList store={combobox}>
          <ComboboxRenderer store={combobox} items={matches()} itemSize={40}>
            {(item) => (
              <Ariakit.ComboboxItem
                {...omit(item, "value")}
                class="select-item"
                value={item.value}
              >
                <span class="select-item-value">{item.value}</span>
              </Ariakit.ComboboxItem>
            )}
          </ComboboxRenderer>
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </div>
  );
}
