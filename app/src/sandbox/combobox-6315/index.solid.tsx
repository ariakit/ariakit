import * as Ariakit from "@ariakit/solid";
import { createMemo, createSignal, For } from "solid-js";

const drinks = ["Cafeteria", "Café au lait", "Caramel latte", "Chai tea"];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");
  const matches = createMemo(() => {
    const search = normalize(searchValue());
    return drinks.filter((drink) => normalize(drink).startsWith(search));
  });

  return (
    <>
      <Ariakit.ComboboxProvider setValue={setSearchValue}>
        <p>
          Decomposed sample: <b>{"cafe\u0301"}</b>
        </p>
        <Ariakit.ComboboxLabel>Your favorite drink</Ariakit.ComboboxLabel>
        <Ariakit.Combobox
          placeholder="e.g., Caramel latte"
          autoSelect
          autoComplete="both"
        />
        <Ariakit.ComboboxPopover gutter={8} sameWidth>
          <For each={matches()}>
            {(drink) => <Ariakit.ComboboxItem value={drink} />}
          </For>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <button type="button">Save</button>
      <output>{searchValue()}</output>
    </>
  );
}
