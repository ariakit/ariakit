import {
  ComboboxItem,
  ComboboxItemCheck,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectArrow,
} from "@ariakit/react";
import { ComboboxSelectLabel } from "@ariakit/ui/components/combobox.ariakit.react";
import {
  comboboxItem,
  comboboxItemCheck,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { useState } from "react";

const foods = ["Apple", "Bread", "Cake", "Pasta", "Soup"];

export default function Example() {
  const [selected, setSelected] = useState(["Apple", "Cake"]);
  return (
    <ComboboxProvider selectedValue={selected} setSelectedValue={setSelected}>
      <div className="grid grid-cols-[minmax(0,16rem)] gap-2">
        <ComboboxSelectLabel>Favorite food</ComboboxSelectLabel>
        <ComboboxSelect
          {...comboboxSelect.jsx({
            $kind: "field",
            className: "items-center justify-between",
          })}
        >
          {selected.length === 1 ? selected[0] : `${selected.length} selected`}
          <ComboboxSelectArrow />
        </ComboboxSelect>
      </div>
      <ComboboxPopover
        portal
        sameWidth
        gutter={8}
        shift="content"
        {...comboboxPopover.jsx()}
      >
        {foods.map((food) => (
          <ComboboxItem key={food} value={food} {...comboboxItem.jsx()}>
            <ComboboxItemCheck {...comboboxItemCheck.jsx()} /> {food}
          </ComboboxItem>
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}
