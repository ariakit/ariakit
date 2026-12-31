import * as Ariakit from "@ariakit/solid";
import { For } from "solid-js";

const items = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry" },
];

export default function Example() {
  const select = Ariakit.createComboboxStore({
    defaultSelectedValue: "apple",
  });
  const storeItems = Ariakit.useStoreState(select, "items");
  return (
    <div>
      <Ariakit.ComboboxSelectLabel store={select}>
        Favorite fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={select} />
      <Ariakit.ComboboxPopover store={select} gutter={4} sameWidth>
        {items.map((item) => (
          <Ariakit.ComboboxItem value={item.value}>
            {item.label}
          </Ariakit.ComboboxItem>
        ))}
      </Ariakit.ComboboxPopover>
      <ul aria-label="Store items">
        <For each={storeItems()}>{(item) => <li>{item.children}</li>}</For>
      </ul>
    </div>
  );
}
