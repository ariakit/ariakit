import * as Ariakit from "@ariakit/solid";

const values = ["Apple", "Banana", "Grape"];

export default function Example() {
  return (
    <>
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <Ariakit.ComboboxSelectLabel>
          Favorite fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect>
          <Ariakit.ComboboxSelectedValue />
        </Ariakit.ComboboxSelect>
        <Ariakit.ComboboxPopover modal>
          <Ariakit.ComboboxInput aria-label="Search fruits" />
          <Ariakit.ComboboxList>
            {values.map((value) => (
              <Ariakit.ComboboxItem value={value} />
            ))}
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <button>Outside</button>
    </>
  );
}
