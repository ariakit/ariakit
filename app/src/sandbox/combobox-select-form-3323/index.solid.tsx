import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { For, createMemo, createSignal } from "solid-js";

const list = ["Apple", "Banana", "Cherry", "Grape", "Lemon", "Orange"];

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");
  const [submitted, setSubmitted] = createSignal(false);

  const matches = createMemo(() => {
    return matchSorter(list, searchValue(), {
      baseSort: (a, b) => (a.index < b.index ? -1 : 1),
    });
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
      }}
    >
      <Ariakit.ComboboxProvider
        defaultSelectedValue="Apple"
        resetValueOnHide
        setValue={setSearchValue}
      >
        <Ariakit.ComboboxSelectLabel>
          Favorite fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover gutter={4} sameWidth>
          <Ariakit.ComboboxInput autoSelect placeholder="Search..." />
          <Ariakit.ComboboxList>
            <For each={matches()}>
              {(value) => <Ariakit.ComboboxItem value={value} />}
            </For>
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      {submitted() && <div>Form submitted</div>}
    </form>
  );
}
