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

/**
 * A picker where the ID of an option says whether its tag is selected. The
 * button adds a tag while the input keeps the focus.
 */
function TagPicker() {
  const [selectedTags, setSelectedTags] = useState(["Apple"]);
  return (
    <Ariakit.ComboboxProvider
      selectedValue={selectedTags}
      setSelectedValue={setSelectedTags}
    >
      <Ariakit.ComboboxLabel>Tags</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoComplete="both" />
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setSelectedTags((tags) => [...tags, "Orange"])}
      >
        Add Orange
      </button>
      <Ariakit.ComboboxPopover aria-label="Tags" hideOnInteractOutside={false}>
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

/** One input for the items of two lists, which have their own stores. */
function ListItems() {
  const work = Ariakit.useComboboxStore({ defaultSelectedValue: ["Apple"] });
  const home = Ariakit.useComboboxStore({ defaultSelectedValue: ["Orange"] });
  const [isHome, setIsHome] = useState(true);
  const store = isHome ? home : work;
  return (
    <div>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setIsHome((isHome) => !isHome)}
      >
        {isHome ? "Show work list" : "Show home list"}
      </button>
      <Ariakit.ComboboxLabel store={store}>List items</Ariakit.ComboboxLabel>
      <Ariakit.Combobox store={store} autoComplete="both" />
      <Ariakit.ComboboxPopover
        store={store}
        aria-label="List items"
        hideOnInteractOutside={false}
      >
        {recipes.map((recipe) => (
          <Ariakit.ComboboxItem
            key={recipe}
            id={`list-item-${recipe}`}
            value={recipe}
            resetValueOnSelect={false}
          />
        ))}
      </Ariakit.ComboboxPopover>
    </div>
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

interface RecordSuggestionsProps {
  label: string;
  /** Whether to set the new active ID together with the IDs of the options. */
  updateActiveId?: boolean;
}

/** Suggestions that get the ID of their record a moment after one is active. */
function RecordSuggestions({ label, updateActiveId }: RecordSuggestionsProps) {
  const [activeId, setActiveId] = useState<string | null | undefined>(null);
  const [status, setStatus] = useState("local");

  useEffect(() => {
    if (!activeId) return;
    const timeout = window.setTimeout(() => {
      setStatus("record");
      if (!updateActiveId) return;
      setActiveId(activeId.replace("local", "record"));
    }, 100);
    return () => window.clearTimeout(timeout);
  }, [activeId, updateActiveId]);

  return (
    <Ariakit.ComboboxProvider activeId={activeId} setActiveId={setActiveId}>
      <Ariakit.ComboboxLabel>{label}</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoComplete="both" />
      <Ariakit.ComboboxPopover aria-label={label}>
        {recipes.map((recipe) => (
          <Ariakit.ComboboxItem
            key={recipe}
            id={`${label.replace(" ", "-")}-${status}-${recipe}`}
            value={recipe}
          />
        ))}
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
      <ListItems />
      <RecordSuggestions label="Records" />
      <RecordSuggestions label="Linked records" updateActiveId />
    </>
  );
}
