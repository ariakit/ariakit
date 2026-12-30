import * as Ariakit from "@ariakit/solid";
import { createUniqueId } from "solid-js";

export default function Example() {
  const baseId = createUniqueId();
  const items = [
    { id: `${baseId}/apple`, value: "Apple" },
    { id: `${baseId}/banana`, value: "Banana" },
    { id: `${baseId}/grape`, value: "Grape", disabled: true },
    { id: `${baseId}/orange`, value: "Orange" },
  ] satisfies Ariakit.ComboboxItemProps[];
  return (
    <Ariakit.ComboboxProvider defaultItems={items} defaultSelectedValue="Apple">
      <Ariakit.ComboboxSelectLabel>Favorite fruit</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover sameWidth gutter={4} unmountOnHide>
        {items.map((item) => (
          <Ariakit.ComboboxItem {...item} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
