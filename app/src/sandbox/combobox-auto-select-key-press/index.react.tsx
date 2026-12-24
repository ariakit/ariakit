import * as ak from "@ariakit/react";
import {
  comboboxField,
  comboboxInput,
  comboboxItem,
  comboboxLabel,
  comboboxList,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { useState } from "react";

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
  const [searchValue, setSearchValue] = useState("");
  const [limit, setLimit] = useState(pageSize);

  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(searchValue.toLowerCase()),
  );
  const visibleMatches = matches.slice(0, limit);

  return (
    <ak.ComboboxProvider
      setInputValue={(value) => {
        setSearchValue(value);
        setLimit(pageSize);
      }}
    >
      <div {...comboboxField.jsx()}>
        <ak.ComboboxLabel {...comboboxLabel.jsx()}>Fruit</ak.ComboboxLabel>
        <ak.Combobox
          autoSelect
          placeholder="e.g., Apple"
          {...comboboxInput.jsx()}
        />
      </div>
      <ak.ComboboxPopover gutter={4} sameWidth {...comboboxPopover.jsx()}>
        <ak.ComboboxList {...comboboxList.jsx()}>
          {visibleMatches.map((fruit, index) => (
            <ak.ComboboxItem
              key={fruit}
              value={fruit}
              onFocus={() => {
                if (index < limit - preloadCount) return;
                setLimit(limit + pageSize);
              }}
              {...comboboxItem.jsx()}
            />
          ))}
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
  const [searchValue, setSearchValue] = useState("");
  const [page, setPage] = useState<keyof typeof pages>("Workspace");

  const matches = pages[page].filter((command) =>
    command.toLowerCase().includes(searchValue.toLowerCase()),
  );

  return (
    <ak.ComboboxProvider
      inputValue={searchValue}
      setInputValue={setSearchValue}
    >
      <div {...comboboxField.jsx()}>
        <ak.ComboboxLabel {...comboboxLabel.jsx()}>Command</ak.ComboboxLabel>
        <ak.Combobox
          autoSelect
          placeholder="e.g., Projects"
          {...comboboxInput.jsx()}
        />
      </div>
      <ak.ComboboxPopover gutter={4} sameWidth {...comboboxPopover.jsx()}>
        <ak.ComboboxList {...comboboxList.jsx()}>
          {matches.map((command) => (
            <ak.ComboboxItem
              key={command}
              value={command}
              setValueOnClick={false}
              hideOnClick={command !== "Projects"}
              onClick={() => {
                if (command !== "Projects") return;
                setPage(command);
                setSearchValue("");
              }}
              {...comboboxItem.jsx()}
            />
          ))}
        </ak.ComboboxList>
      </ak.ComboboxPopover>
    </ak.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <div className="grid w-60 gap-4">
      <FruitCombobox />
      <CommandCombobox />
    </div>
  );
}
