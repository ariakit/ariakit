import { Button } from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createDeferred, createMemo, createSignal, For } from "solid-js";
import list from "../combobox-multiple/list.ts";
import { Combobox, ComboboxItem } from "./combobox-multiple.solid.tsx";

export default function Example() {
  const [value, setValue] = createSignal("");
  const [values, setValues] = createSignal(["Bacon"]);
  const deferredValue = createDeferred(value);

  const matches = createMemo(() => matchSorter(list, deferredValue()));

  return (
    <>
      <Combobox
        label="Your favorite food"
        placeholder="e.g., Apple, Burger"
        value={value()}
        onChange={setValue}
        values={values()}
        onValuesChange={setValues}
      >
        <For each={matches()}>{(value) => <ComboboxItem value={value} />}</For>
        {!matches().length && <div class="no-results">No results found</div>}
      </Combobox>
      <Button>After combobox</Button>
    </>
  );
}
