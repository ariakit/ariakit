import {
  Combobox,
  ComboboxItem,
  ComboboxLabel,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/react";
import {
  comboboxField,
  comboboxInput,
  comboboxItem,
  comboboxLabel,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { useState } from "react";

const cities = ["Lisbon", "Osaka", "San Diego", "San Juan", "Tokyo"];

export default function Example() {
  const [search, setSearch] = useState("");
  const query = search.toLowerCase();
  const matches = cities.filter((city) => city.toLowerCase().includes(query));
  return (
    <ComboboxProvider setInputValue={setSearch}>
      <div {...comboboxField.jsx({ className: "w-64 max-w-full" })}>
        <ComboboxLabel {...comboboxLabel.jsx()}>Destination</ComboboxLabel>
        <Combobox placeholder="Enter a city" {...comboboxInput.jsx()} />
        <ComboboxPopover gutter={4} sameWidth {...comboboxPopover.jsx()}>
          {matches.map((city) => (
            <ComboboxItem
              key={city}
              value={city}
              focusOnHover
              {...comboboxItem.jsx()}
            />
          ))}
          {!matches.length && (
            <ComboboxItem disabled {...comboboxItem.jsx({ $disabled: true })}>
              No matching cities
            </ComboboxItem>
          )}
        </ComboboxPopover>
      </div>
    </ComboboxProvider>
  );
}
