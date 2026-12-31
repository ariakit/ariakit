import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { createSignal, For } from "solid-js";
import { styles } from "../styles.solid.ts";

function GroupedFruit() {
  return (
    <ak.SelectProvider>
      <ak.SelectLabel>Fruit</ak.SelectLabel>
      <ak.SelectAnchor>
        <ak.Select {...styles(comboboxSelect)} />
      </ak.SelectAnchor>
      <ak.SelectPopover {...styles(comboboxPopover)}>
        <ak.SelectHeading>Choose fruit</ak.SelectHeading>
        <ak.SelectGroup>
          <ak.SelectGroupLabel>Orchard</ak.SelectGroupLabel>
          <ak.SelectItem {...styles(comboboxItem)} value="Apple" disabled />
          <ak.SelectItem {...styles(comboboxItem)} value="Pear" />
          <ak.SelectSeparator />
          <ak.SelectItem {...styles(comboboxItem)} value="Plum" />
        </ak.SelectGroup>
        <ak.SelectDismiss {...styles(button)}>Close</ak.SelectDismiss>
      </ak.SelectPopover>
    </ak.SelectProvider>
  );
}

function PositionGrid() {
  return (
    <ak.SelectProvider defaultValue="Left">
      <ak.SelectLabel>Position</ak.SelectLabel>
      <ak.Select {...styles(comboboxSelect)} />
      <ak.SelectPopover {...styles(comboboxPopover)}>
        <ak.SelectList role="grid">
          <ak.SelectRow class="flex">
            {["Left", "Right"].map((value) => (
              <ak.SelectItem
                {...styles(comboboxItem)}
                role="gridcell"
                value={value}
                hideOnClick={false}
              />
            ))}
          </ak.SelectRow>
        </ak.SelectList>
      </ak.SelectPopover>
    </ak.SelectProvider>
  );
}

function FilteredFruit() {
  const [query, setQuery] = createSignal("");

  const matches = () =>
    ["Pear", "Plum"].filter((value) =>
      value.toLowerCase().startsWith(query().toLowerCase()),
    );

  return (
    <ak.ComboboxProvider setInputValue={setQuery} resetValueOnHide={false}>
      <ak.SelectProvider defaultValue="Pear">
        <ak.SelectLabel>Favorite fruit</ak.SelectLabel>
        <ak.Select {...styles(comboboxSelect)} />
        <ak.SelectPopover {...styles(comboboxPopover)}>
          <ak.Combobox {...styles(comboboxInput)} aria-label="Filter" />
          <ak.ComboboxList>
            <For each={matches()}>
              {(value) => (
                <ak.SelectItem
                  value={value}
                  render={(props) => <ak.ComboboxItem {...props} />}
                />
              )}
            </For>
          </ak.ComboboxList>
        </ak.SelectPopover>
      </ak.SelectProvider>
    </ak.ComboboxProvider>
  );
}

function Toppings() {
  const [order, setOrder] = createSignal("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setOrder(
          data
            .getAll("topping")
            .filter((value) => typeof value === "string")
            .join(", "),
        );
      }}
    >
      <ak.SelectProvider defaultValue={["Pear", "Peach"]}>
        <ak.SelectLabel>Toppings</ak.SelectLabel>
        <ak.Select {...styles(comboboxSelect)} name="topping">
          <ak.SelectValue<string[]>>
            {(values) => values.join(", ")}
          </ak.SelectValue>
        </ak.Select>
        <ak.SelectPopover {...styles(comboboxPopover)}>
          <ak.SelectItem {...styles(comboboxItem)} value="Pear">
            <ak.SelectItemCheck>✓</ak.SelectItemCheck>
            <ak.SelectItemSelected>
              {(selected) => (selected ? "Remove pear" : "Add pear")}
            </ak.SelectItemSelected>
          </ak.SelectItem>
          <ak.SelectItem {...styles(comboboxItem)} value="Plum" />
          <ak.SelectItem {...styles(comboboxItem)} value="Plum">
            Plum (seasonal)
          </ak.SelectItem>
        </ak.SelectPopover>
      </ak.SelectProvider>
      <ak.Button {...styles(button)} type="submit">
        Order
      </ak.Button>
      <output>{order()}</output>
    </form>
  );
}

export default function Example() {
  return (
    <div class="grid gap-2">
      <GroupedFruit />
      <PositionGrid />
      <FilteredFruit />
      <Toppings />
    </div>
  );
}
