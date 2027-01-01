import {
  ComboboxItem,
  ComboboxList,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
} from "@ariakit/react";
import {
  ComboboxInput,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import {
  comboboxEmpty,
  comboboxItem,
  comboboxList,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { useState } from "react";

const fruits = ["Apple", "Banana", "Grape", "Orange", "Peach", "Pear", "Plum"];

export default function Example() {
  const [inputValue, setInputValue] = useState("");
  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(inputValue.toLowerCase()),
  );
  return (
    <ComboboxProvider
      resetValueOnHide
      defaultSelectedValue="Apple"
      inputValue={inputValue}
      setInputValue={setInputValue}
    >
      <div className="grid grid-cols-[minmax(0,16rem)] gap-2">
        <ComboboxSelectLabel>Your favorite fruit</ComboboxSelectLabel>
        <ComboboxSelect
          name="fruit"
          {...comboboxSelect.jsx({
            $kind: "field",
            className: "items-center justify-between",
          })}
        />
      </div>
      <ComboboxPopover
        portal
        sameWidth
        gutter={8}
        {...comboboxPopover.jsx({ className: "flex flex-col gap-1" })}
      >
        <ComboboxInput
          autoSelect
          aria-label="Search fruits"
          placeholder="Search…"
        />
        <ComboboxList {...comboboxList.jsx()}>
          {matches.map((fruit) => (
            <ComboboxItem key={fruit} value={fruit} {...comboboxItem.jsx()} />
          ))}
        </ComboboxList>
        <p role="status" {...comboboxEmpty.jsx({ className: "empty:sr-only" })}>
          {matches.length ? "" : "No fruits found"}
        </p>
      </ComboboxPopover>
    </ComboboxProvider>
  );
}
