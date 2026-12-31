import * as Ariakit from "@ariakit/solid";
import { createEffect, createSignal } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const combobox = Ariakit.createComboboxStore({
    get open() {
      return open();
    },
    setOpen,
  });

  const value = Ariakit.useStoreState(combobox, "value");

  createEffect(
    () => open() && value().length < 1,
    (empty) => {
      if (empty) {
        setOpen(false);
      }
    },
  );

  return (
    <>
      <Ariakit.ComboboxLabel store={combobox} class="label">
        Your favorite fruit
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        store={combobox}
        placeholder="e.g., Apple"
        class="combobox"
      />
      <Ariakit.ComboboxPopover
        store={combobox}
        gutter={8}
        sameWidth
        class="popover"
      >
        <Ariakit.ComboboxItem class="combobox-item" value="Apple">
          🍎 Apple
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Grape">
          🍇 Grape
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Orange">
          🍊 Orange
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Strawberry">
          🍓 Strawberry
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Watermelon">
          🍉 Watermelon
        </Ariakit.ComboboxItem>
      </Ariakit.ComboboxPopover>
    </>
  );
}
