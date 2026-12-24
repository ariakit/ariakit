import * as Ariakit from "@ariakit/react";
import { useEffect, useMemo, useState } from "react";

const recipes = ["Apple", "Grape", "Orange", "Strawberry", "Watermelon"];

function DelayedResults() {
  const [inputValue, setInputValue] = useState("");
  const [query, setQuery] = useState("");
  const pending = inputValue !== query;

  useEffect(() => {
    const timeout = window.setTimeout(() => setQuery(inputValue), 2000);
    return () => window.clearTimeout(timeout);
  }, [inputValue]);

  const matches = useMemo(() => {
    const normalizedQuery = query.toLowerCase();
    return recipes.filter((recipe) =>
      recipe.toLowerCase().includes(normalizedQuery),
    );
  }, [query]);

  return (
    <Ariakit.ComboboxProvider
      inputValue={inputValue}
      setInputValue={setInputValue}
    >
      <Ariakit.ComboboxLabel>Recipe</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoComplete="both" autoSelect />
      <div role="status">
        {pending ? "Updating results…" : "Results updated"}
      </div>
      <Ariakit.ComboboxPopover>
        {matches.map((recipe) => (
          <Ariakit.ComboboxItem key={recipe} value={recipe} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

const tagGroups = [
  { label: "Recent", tags: ["Apple"] },
  { label: "All tags", tags: recipes },
];

/** A picker where the ID of an option says whether its tag is selected. */
function TagPicker() {
  const [selectedTags, setSelectedTags] = useState(["Apple"]);
  return (
    <Ariakit.ComboboxProvider
      selectedValue={selectedTags}
      setSelectedValue={setSelectedTags}
    >
      <Ariakit.ComboboxLabel>Tags</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoComplete="both" />
      <Ariakit.ComboboxPopover aria-label="Tags">
        {tagGroups.map(({ label, tags }) => (
          <Ariakit.ComboboxGroup key={label}>
            <Ariakit.ComboboxGroupLabel>{label}</Ariakit.ComboboxGroupLabel>
            {tags.map((tag) => {
              const status = selectedTags.includes(tag)
                ? "selected"
                : "unselected";
              return (
                <Ariakit.ComboboxItem
                  key={tag}
                  id={`${label.replace(" ", "-")}-${tag}-${status}`}
                  value={tag}
                  resetValueOnSelect={false}
                />
              );
            })}
          </Ariakit.ComboboxGroup>
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

/** A grid, where Ctrl+Home moves to the first tag, also when it is active. */
function TagGrid() {
  return (
    <Ariakit.ComboboxProvider defaultSelectedValue={["Apple"]}>
      <Ariakit.ComboboxLabel>Tag grid</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoComplete="both" />
      <Ariakit.ComboboxPopover role="grid" aria-label="Tag grid">
        <Ariakit.ComboboxRow>
          {recipes.map((tag) => (
            <Ariakit.ComboboxItem
              key={tag}
              role="gridcell"
              value={tag}
              resetValueOnSelect={false}
            />
          ))}
        </Ariakit.ComboboxRow>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  const combobox = Ariakit.useComboboxStore();
  return (
    <>
      <Ariakit.ComboboxLabel store={combobox} className="label">
        Your favorite fruit
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        store={combobox}
        placeholder="e.g., Apple"
        className="combobox"
        autoComplete="inline"
      />
      <Ariakit.ComboboxPopover
        store={combobox}
        gutter={8}
        sameWidth
        className="popover"
      >
        <Ariakit.ComboboxItem className="combobox-item" value="Apple">
          🍎 Apple
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem className="combobox-item" value="Grape">
          🍇 Grape
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem className="combobox-item" value="Orange">
          🍊 Orange
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem className="combobox-item" value="Strawberry">
          🍓 Strawberry
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem className="combobox-item" value="Watermelon">
          🍉 Watermelon
        </Ariakit.ComboboxItem>
      </Ariakit.ComboboxPopover>
      <DelayedResults />
      <TagPicker />
      <TagGrid />
    </>
  );
}
