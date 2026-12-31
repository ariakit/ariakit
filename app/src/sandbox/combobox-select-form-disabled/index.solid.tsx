import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [renderedDisabled, setRenderedDisabled] = createSignal(false);
  const [submittedNames, setSubmittedNames] = createSignal<string[] | null>(
    null,
  );

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          window.alert(data.get("select"));
        }}
      >
        <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
          <Ariakit.ComboboxSelectLabel>
            Favorite fruit
          </Ariakit.ComboboxSelectLabel>
          <Ariakit.ComboboxSelect
            name="select"
            disabled
            class="pointer-events-none"
          />
          <Ariakit.ComboboxPopover gutter={4} sameWidth unmountOnHide>
            <Ariakit.ComboboxItem value="Apple" />
            <Ariakit.ComboboxItem value="Banana" />
            <Ariakit.ComboboxItem value="Grape" />
            <Ariakit.ComboboxItem value="Orange" />
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
        <Ariakit.Button type="submit">Submit</Ariakit.Button>
      </form>

      <form
        aria-label="Transformed disabled selects"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmittedNames([...data.keys()]);
        }}
      >
        <Ariakit.SelectProvider defaultValue="Apple">
          <Ariakit.SelectLabel>Select accessible</Ariakit.SelectLabel>
          <Ariakit.Select
            name="select-accessible"
            disabled
            accessibleWhenDisabled
          />
        </Ariakit.SelectProvider>

        <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
          <Ariakit.ComboboxSelectLabel>
            Combobox accessible
          </Ariakit.ComboboxSelectLabel>
          <Ariakit.ComboboxSelect
            name="combobox-accessible"
            disabled
            accessibleWhenDisabled
          />
        </Ariakit.ComboboxProvider>

        <Ariakit.SelectProvider defaultValue="Apple">
          <Ariakit.SelectLabel>Select aria disabled</Ariakit.SelectLabel>
          <Ariakit.Select name="select-aria" aria-disabled="true" />
        </Ariakit.SelectProvider>

        <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
          <Ariakit.ComboboxSelectLabel>
            Combobox aria disabled
          </Ariakit.ComboboxSelectLabel>
          <Ariakit.ComboboxSelect name="combobox-aria" aria-disabled="true" />
        </Ariakit.ComboboxProvider>

        <Ariakit.SelectProvider defaultValue="Apple">
          <Ariakit.SelectLabel>Select rendered</Ariakit.SelectLabel>
          <Ariakit.Select<"div">
            name="select-rendered"
            disabled={renderedDisabled()}
            render={(props) => <div {...props} />}
          />
        </Ariakit.SelectProvider>

        <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
          <Ariakit.ComboboxSelectLabel>
            Combobox rendered
          </Ariakit.ComboboxSelectLabel>
          <Ariakit.ComboboxSelect<"div">
            name="combobox-rendered"
            disabled={renderedDisabled()}
            render={(props) => <div {...props} />}
          />
        </Ariakit.ComboboxProvider>

        <label>
          <input
            type="checkbox"
            checked={renderedDisabled()}
            onChange={(event) =>
              setRenderedDisabled(event.currentTarget.checked)
            }
          />
          Disable rendered selects
        </label>
        <button type="submit">Submit transformed selects</button>
        <output>
          {submittedNames()
            ? submittedNames()?.join(", ") || "No values submitted"
            : "Not submitted"}
        </output>
      </form>
    </>
  );
}
