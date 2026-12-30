import * as Ariakit from "@ariakit/solid";

const fruits = ["Apple", "Grape", "Orange", "Strawberry", "Watermelon"];

export default function Example() {
  return (
    <Ariakit.ComboboxProvider>
      <Ariakit.ComboboxLabel class="label">
        Your favorite fruit
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox placeholder="e.g., Apple" class="combobox" />
      <Ariakit.ComboboxPopover gutter={8} sameWidth class="popover">
        {fruits.map((f) => (
          <Ariakit.ComboboxItem value={f} class="combobox-item">
            <Ariakit.ComboboxItemValue />
          </Ariakit.ComboboxItem>
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
