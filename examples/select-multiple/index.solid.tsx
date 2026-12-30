import {
  ComboboxItem,
  ComboboxItemCheck,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectArrow,
  ComboboxSelectLabel,
} from "@ariakit/solid";
import { createSignal } from "solid-js";
import list from "./list.ts";
import "./style.css";

function renderValue(value: string[]) {
  if (value.length === 0) return "No food selected";
  if (value.length === 1) return value[0];
  return `${value.length} food selected`;
}

export default function Example() {
  const [value, setValue] = createSignal(["Apple", "Cake"]);
  return (
    <div class="wrapper">
      <ComboboxProvider selectedValue={value()} setSelectedValue={setValue}>
        <ComboboxSelectLabel>Favorite food</ComboboxSelectLabel>
        <ComboboxSelect class="button">
          {renderValue(value())}
          <ComboboxSelectArrow />
        </ComboboxSelect>
        <ComboboxPopover gutter={4} sameWidth unmountOnHide class="popover">
          {list.map((value) => (
            <ComboboxItem value={value} class="select-item">
              <ComboboxItemCheck />
              {value}
            </ComboboxItem>
          ))}
        </ComboboxPopover>
      </ComboboxProvider>
    </div>
  );
}
