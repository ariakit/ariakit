import * as Ariakit from "@ariakit/solid";
import { For, createMemo, createSignal } from "solid-js";
import { countries } from "./countries.ts";
import "./style.css";

const defaultCountry = "Afghanistan";
const restoreSentinel = "Zimbabwe";

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");

  const matches = createMemo(() => {
    const query = searchValue().toLowerCase();
    return countries.filter((country) => country.toLowerCase().includes(query));
  });

  return (
    <div class="root">
      <Ariakit.ComboboxProvider
        defaultSelectedValue={defaultCountry}
        resetValueOnHide
        setValue={setSearchValue}
      >
        <Ariakit.ComboboxSelectLabel class="label">
          Country
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect class="button" />
        <Ariakit.ComboboxPopover
          class="popover"
          gutter={4}
          sameWidth
          unmountOnHide
        >
          <div class="combobox-wrapper">
            <Ariakit.ComboboxInput
              aria-label="Search countries"
              autoSelect
              class="combobox"
              placeholder="Search countries"
            />
          </div>
          <Ariakit.ComboboxList>
            <For each={matches()}>
              {(country) => (
                <Ariakit.ComboboxItem
                  class="popover-item"
                  data-restore-sentinel={
                    country === restoreSentinel ? "" : undefined
                  }
                  value={country}
                />
              )}
            </For>
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}
