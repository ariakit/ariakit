import * as Ariakit from "@ariakit/solid";
import { createEffect, createSignal } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  createEffect(
    () => open() && value().length < 1,
    (empty) => {
      if (empty) {
        setOpen(false);
      }
    },
  );

  return (
    <Ariakit.ComboboxProvider
      open={open()}
      setOpen={setOpen}
      value={value()}
      setValue={setValue}
    >
      <Ariakit.ComboboxLabel class="label">
        Your favorite fruit
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox placeholder="e.g., Apple" class="combobox" />
      <Ariakit.ComboboxPopover gutter={8} sameWidth class="popover">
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
    </Ariakit.ComboboxProvider>
  );
}
