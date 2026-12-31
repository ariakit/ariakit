import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [value, setValue] = createSignal("");

  return (
    <>
      <Ariakit.ComboboxProvider
        virtualFocus={false}
        value={value()}
        setValue={setValue}
      >
        <Ariakit.ComboboxLabel>Fruit</Ariakit.ComboboxLabel>
        <Ariakit.Combobox autoComplete="inline" />
        <Ariakit.ComboboxPopover>
          <Ariakit.ComboboxItem value="Apple" />
          <Ariakit.ComboboxItem value="Banana" />
          <Ariakit.ComboboxItem value="Cherry" />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <output>{value()}</output>
    </>
  );
}
