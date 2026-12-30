import * as ak from "@ariakit/solid";
import {
  comboboxField,
  comboboxInput,
  comboboxItem,
  comboboxLabel,
  comboboxList,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { createMemo, createSignal, For } from "solid-js";

const fruits = [
  "Apple",
  "Apricot",
  "Avocado",
  "Banana",
  "Cantaloupe",
  "Clementine",
  "Cranberry",
  "Grape",
  "Guava",
  "Orange",
  "Papaya",
  "Peach",
  "Pear",
  "Pineapple",
];

const pageSize = 4;
// Show the next page before the user reaches the end of the list.
const preloadCount = 3;

// Shows more items when the user moves near the end of the list.
function FruitCombobox() {
  const [searchValue, setSearchValue] = createSignal("");
  const [limit, setLimit] = createSignal(pageSize);

  const matches = createMemo(() =>
    fruits.filter((fruit) =>
      fruit.toLowerCase().includes(searchValue().toLowerCase()),
    ),
  );
  const visibleMatches = () => matches().slice(0, limit());

  return (
    <ak.ComboboxProvider
      setInputValue={(value) => {
        setSearchValue(value);
        setLimit(pageSize);
      }}
    >
      <div {...comboboxField.html()}>
        <ak.ComboboxLabel {...comboboxLabel.html()}>Fruit</ak.ComboboxLabel>
        <ak.Combobox
          autoSelect
          placeholder="e.g., Apple"
          {...comboboxInput.html()}
        />
      </div>
      <ak.ComboboxPopover gutter={4} sameWidth {...comboboxPopover.html()}>
        <ak.ComboboxList {...comboboxList.html()}>
          <For each={visibleMatches()}>
            {(fruit, index) => (
              <ak.ComboboxItem
                value={fruit}
                onFocus={() => {
                  if (index() < limit() - preloadCount) return;
                  setLimit(limit() + pageSize);
                }}
                {...comboboxItem.html()}
              />
            )}
          </For>
        </ak.ComboboxList>
      </ak.ComboboxPopover>
    </ak.ComboboxProvider>
  );
}

const pages = {
  Workspace: ["Members", "Projects", "Settings"],
  Projects: ["Design system", "Mobile app", "Website"],
};

// Replaces the items when the user selects one that has its own page.
function CommandCombobox() {
  const [searchValue, setSearchValue] = createSignal("");
  const [page, setPage] = createSignal<keyof typeof pages>("Workspace");

  const matches = createMemo(() =>
    pages[page()].filter((command) =>
      command.toLowerCase().includes(searchValue().toLowerCase()),
    ),
  );

  return (
    <ak.ComboboxProvider
      inputValue={searchValue()}
      setInputValue={setSearchValue}
    >
      <div {...comboboxField.html()}>
        <ak.ComboboxLabel {...comboboxLabel.html()}>Command</ak.ComboboxLabel>
        <ak.Combobox
          autoSelect
          placeholder="e.g., Projects"
          {...comboboxInput.html()}
        />
      </div>
      <ak.ComboboxPopover gutter={4} sameWidth {...comboboxPopover.html()}>
        <ak.ComboboxList {...comboboxList.html()}>
          <For each={matches()}>
            {(command) => (
              <ak.ComboboxItem
                value={command}
                setValueOnClick={false}
                hideOnClick={command !== "Projects"}
                onClick={() => {
                  if (command !== "Projects") return;
                  setPage(command);
                  setSearchValue("");
                }}
                {...comboboxItem.html()}
              />
            )}
          </For>
        </ak.ComboboxList>
      </ak.ComboboxPopover>
    </ak.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <div class="grid w-60 gap-4">
      <FruitCombobox />
      <CommandCombobox />
    </div>
  );
}
