import {
  Combobox,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxItem,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { matchSorter } from "match-sorter";
import * as React from "react";
import data from "./data.ts";

export default function Example() {
  const [value, setValue] = React.useState("");
  const deferredValue = React.useDeferredValue(value);

  const matches = React.useMemo(() => {
    const keys = ["name", "email", "folder"];
    const items = matchSorter(data, deferredValue, {
      keys,
      baseSort: (a, b) => (a.index < b.index ? -1 : 1),
    });
    const groups: Record<string, typeof items> = {};
    for (const item of items) {
      const type = "folder" in item ? "Files" : "Members";
      groups[type] ??= [];
      groups[type].push(item);
    }
    return Object.entries(groups);
  }, [deferredValue]);

  return (
    <div className="flex flex-col gap-2">
      <Combobox
        label="Find records"
        autoSelect
        autoComplete="both"
        placeholder="e.g., John Doe"
        inputValue={value}
        setInputValue={setValue}
        className="w-64"
      >
        {!matches.length && <ComboboxEmpty />}
        {matches.map(([type, items]) => (
          <ComboboxGroup key={type} label={type}>
            {items.map((item) => (
              <ComboboxItem key={item.name} value={item.name} />
            ))}
          </ComboboxGroup>
        ))}
      </Combobox>
    </div>
  );
}
