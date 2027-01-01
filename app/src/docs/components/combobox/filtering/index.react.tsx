import {
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/react";
import {
  ComboboxInput,
  ComboboxLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { comboboxItem, comboboxPopover } from "@ariakit/ui/styles/combobox";
import { useState } from "react";

const fruits = ["Apple", "Banana", "Grape", "Orange", "Peach", "Pear", "Plum"];

export default function Example() {
  const [inputValue, setInputValue] = useState("");
  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(inputValue.toLowerCase()),
  );
  return (
    <ComboboxProvider inputValue={inputValue} setInputValue={setInputValue}>
      <div className="grid grid-cols-[minmax(0,16rem)] gap-2">
        <ComboboxLabel>Your favorite fruit</ComboboxLabel>
        <ComboboxInput autoSelect placeholder="e.g., Apple" />
        <p role="status" className="text-sm empty:sr-only">
          {matches.length ? "" : "No fruits found"}
        </p>
      </div>
      <ComboboxPopover
        portal
        sameWidth
        gutter={8}
        {...comboboxPopover.jsx({ className: "empty:hidden" })}
      >
        {matches.map((fruit) => (
          <ComboboxItem
            key={fruit}
            value={fruit}
            {...comboboxItem.jsx({ $hoverOffset: true })}
          />
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}
