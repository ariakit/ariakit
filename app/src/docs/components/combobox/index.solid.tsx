import {
  Combobox,
  ComboboxItem,
  ComboboxLabel,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/solid";
import {
  comboboxField,
  comboboxInput,
  comboboxItem,
  comboboxLabel,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { createMemo, createSignal, For } from "solid-js";

const cities = ["Lisbon", "Osaka", "San Diego", "San Juan", "Tokyo"];

export default function Example() {
  const [search, setSearch] = createSignal("");
  const matches = createMemo(() => {
    const query = search().toLowerCase();
    return cities.filter((city) => city.toLowerCase().includes(query));
  });
  return (
    <ComboboxProvider setInputValue={setSearch}>
      <div {...comboboxField.html({ class: "w-64 max-w-full" })}>
        <ComboboxLabel {...comboboxLabel.html()}>Destination</ComboboxLabel>
        <Combobox placeholder="Enter a city" {...comboboxInput.html()} />
        <ComboboxPopover gutter={4} sameWidth {...comboboxPopover.html()}>
          <For
            each={matches()}
            fallback={
              <ComboboxItem
                disabled
                {...comboboxItem.html({ $disabled: true })}
              >
                No matching cities
              </ComboboxItem>
            }
          >
            {(city) => (
              <ComboboxItem
                value={city}
                focusOnHover
                {...comboboxItem.html()}
              />
            )}
          </For>
        </ComboboxPopover>
      </div>
    </ComboboxProvider>
  );
}
