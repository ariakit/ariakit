import * as Ariakit from "@ariakit/solid";
import "./style.css";

const list = [
  "Apple",
  "Bacon",
  "Banana",
  "Broccoli",
  "Burger",
  "Cake",
  "Candy",
];

export default function Example() {
  return (
    <Ariakit.ComboboxProvider>
      <Ariakit.ComboboxLabel class="label">
        Your favorite food
      </Ariakit.ComboboxLabel>
      <div class="combobox-wrapper">
        <Ariakit.Combobox
          autoSelect
          placeholder="e.g., Apple"
          class="combobox"
        />
        <Ariakit.ComboboxCancel class="button secondary combobox-cancel" />
      </div>
      <Ariakit.ComboboxPopover gutter={4} sameWidth class="popover">
        {list.map((value) => (
          <Ariakit.ComboboxItem value={value} class="combobox-item" />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
