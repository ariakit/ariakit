import {
  ComboboxItem,
  ComboboxItemCheck,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/react";
import {
  ComboboxInput,
  ComboboxLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import {
  comboboxItem,
  comboboxItemCheck,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { useState } from "react";

const fruits = ["Apple", "Grape", "Orange", "Strawberry", "Watermelon"];

export default function Example() {
  const [selected, setSelected] = useState(["Apple"]);
  return (
    <ComboboxProvider selectedValue={selected} setSelectedValue={setSelected}>
      <div className="grid grid-cols-[minmax(0,16rem)] gap-2">
        <ComboboxLabel>Your favorite fruits</ComboboxLabel>
        <ComboboxInput autoComplete="none" placeholder="e.g., Apple" />
        <p className="text-sm">Selected: {selected.join(", ") || "none"}</p>
      </div>
      <ComboboxPopover
        portal
        sameWidth
        gutter={8}
        shift="content"
        {...comboboxPopover.jsx()}
      >
        {fruits.map((fruit) => (
          <ComboboxItem
            key={fruit}
            value={fruit}
            {...comboboxItem.jsx({ $hoverOffset: true })}
          >
            <ComboboxItemCheck {...comboboxItemCheck.jsx()} /> {fruit}
          </ComboboxItem>
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}
