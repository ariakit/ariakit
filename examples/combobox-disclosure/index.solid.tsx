import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <Ariakit.ComboboxProvider>
      <Ariakit.ComboboxLabel class="label">
        Your favorite food
      </Ariakit.ComboboxLabel>
      <div class="combobox-wrapper">
        <Ariakit.Combobox placeholder="e.g., Pizza" class="combobox" />
        <Ariakit.ComboboxDisclosure class="button secondary disclosure" />
      </div>
      <Ariakit.ComboboxPopover gutter={4} sameWidth class="popover">
        <Ariakit.ComboboxItem class="combobox-item" value="Pizza">
          🍕 Pizza
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Burger">
          🍔 Burger
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Spaghetti">
          🍝 Spaghetti
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Sushi">
          🍣 Sushi
        </Ariakit.ComboboxItem>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
