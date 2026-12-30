import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Fruit</Ariakit.ComboboxLabel>
        <div>
          <Ariakit.Combobox />
          <Ariakit.ComboboxDisclosure
            onMouseDown={(event) => {
              event.preventDefault();
            }}
          />
        </div>
        <Ariakit.ComboboxPopover gutter={4}>
          <Ariakit.ComboboxItem value="Apple" />
          <Ariakit.ComboboxItem value="Banana" />
          <Ariakit.ComboboxItem value="Orange" />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <label>
        Notes
        <input type="text" />
      </label>
    </div>
  );
}
