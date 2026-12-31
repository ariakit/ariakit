import * as Ariakit from "@ariakit/solid";
import { createSignal, For } from "solid-js";

const fruits = ["Apple", "Banana", "Cherry", "Grape", "Lemon", "Orange"];

interface FruitSelectProps {
  label: string;
  listTabIndex?: number;
}

function FruitSelect({ label, listTabIndex }: FruitSelectProps) {
  const [value, setValue] = createSignal("");
  const matches = () =>
    fruits.filter((fruit) =>
      fruit.toLowerCase().includes(value().toLowerCase()),
    );

  return (
    <Ariakit.ComboboxProvider setValue={setValue}>
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover gutter={4}>
        <Ariakit.ComboboxInput aria-label={`Search ${label}`} />
        <Ariakit.ComboboxList
          aria-label={`${label} options`}
          tabindex={listTabIndex}
          style={{ height: "40px", overflow: "auto" }}
        >
          <For each={matches()}>
            {(fruit) => <Ariakit.ComboboxItem value={fruit} />}
          </For>
          {!matches().length && <div role="status">No results</div>}
        </Ariakit.ComboboxList>
        <Ariakit.Button>After {label} options</Ariakit.Button>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function StandaloneFruitList() {
  return (
    <Ariakit.ComboboxProvider>
      <Ariakit.Combobox aria-label="Standalone fruit" />
      <Ariakit.ComboboxList alwaysVisible aria-label="Standalone fruit options">
        {fruits.map((fruit) => (
          <Ariakit.ComboboxItem value={fruit} />
        ))}
      </Ariakit.ComboboxList>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <>
      <FruitSelect label="Default fruit" />
      <FruitSelect label="Authored tab index fruit" listTabIndex={0} />
      <StandaloneFruitList />
    </>
  );
}
