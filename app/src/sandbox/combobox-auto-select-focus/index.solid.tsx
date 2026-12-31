import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [counter, setCounter] = createSignal(0);
  const [searchValue, setSearchValue] = createSignal("");

  const handleFocus = () => {
    setCounter((currentValue) => currentValue + 1);
  };

  return (
    <Ariakit.ComboboxProvider setValue={(newValue) => setSearchValue(newValue)}>
      Number of onFocus calls: {counter()}
      <Ariakit.ComboboxLabel class="label">
        Your favorite fruit
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        autoSelect
        onFocus={handleFocus}
        placeholder="e.g., Apple"
        class="combobox"
      />
      <Ariakit.ComboboxPopover gutter={4} sameWidth class="popover">
        {matchText(searchValue(), "Apple") ? (
          <Ariakit.ComboboxItem class="combobox-item" value="Apple">
            🍎 Apple
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue(), "Grape") ? (
          <Ariakit.ComboboxItem class="combobox-item" value="Apple">
            🍇 Grape
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue(), "Orange") ? (
          <Ariakit.ComboboxItem class="combobox-item" value="Apple">
            🍊 Orange
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue(), "Strawberry") ? (
          <Ariakit.ComboboxItem class="combobox-item" value="Apple">
            🍓 Strawberry
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue(), "Watermelon") ? (
          <Ariakit.ComboboxItem class="combobox-item" value="Apple">
            🍉 Watermelon
          </Ariakit.ComboboxItem>
        ) : null}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function matchText(searchText: string, itemText: string) {
  return itemText.toLowerCase().includes(searchText.toLowerCase());
}
