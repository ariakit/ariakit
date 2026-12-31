import * as Ariakit from "@ariakit/solid";
import { createEffect, createMemo, createSignal, For } from "solid-js";

const recipes = ["Apple", "Grape", "Orange", "Strawberry", "Watermelon"];

function DelayedResults() {
  const [inputValue, setInputValue] = createSignal("");
  const [query, setQuery] = createSignal("");
  const pending = () => inputValue() !== query();

  createEffect(inputValue, (inputValue) => {
    const timeout = window.setTimeout(() => setQuery(inputValue), 2000);
    return () => window.clearTimeout(timeout);
  });

  const matches = createMemo(() => {
    const normalizedQuery = query().toLowerCase();
    return recipes.filter((recipe) =>
      recipe.toLowerCase().includes(normalizedQuery),
    );
  });

  return (
    <Ariakit.ComboboxProvider
      inputValue={inputValue()}
      setInputValue={setInputValue}
    >
      <Ariakit.ComboboxLabel>Recipe</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoComplete="both" autoSelect />
      <div role="status">
        {pending() ? "Updating results…" : "Results updated"}
      </div>
      <Ariakit.ComboboxPopover>
        <For each={matches()}>
          {(recipe) => <Ariakit.ComboboxItem value={recipe} />}
        </For>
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
  const [selectedTags, setSelectedTags] = createSignal(["Apple"]);

  return (
    <Ariakit.ComboboxProvider
      selectedValue={selectedTags()}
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
          <Ariakit.ComboboxGroup>
            <Ariakit.ComboboxGroupLabel>{label}</Ariakit.ComboboxGroupLabel>
            {tags.map((tag) => {
              const status = () =>
                selectedTags().includes(tag) ? "selected" : "unselected";

              return (
                <Ariakit.ComboboxItem
                  id={`${label.replace(" ", "-")}-${tag}-${status()}`}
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
  const work = Ariakit.createComboboxStore({ defaultSelectedValue: ["Apple"] });
  const home = Ariakit.createComboboxStore({
    defaultSelectedValue: ["Orange"],
  });
  const [isHome, setIsHome] = createSignal(true);
  const store = () => (isHome() ? home : work);

  return (
    <div>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setIsHome((isHome) => !isHome)}
      >
        {isHome() ? "Show work list" : "Show home list"}
      </button>
      <Ariakit.ComboboxLabel store={store()}>List items</Ariakit.ComboboxLabel>
      <Ariakit.Combobox store={store()} autoComplete="both" />
      <Ariakit.ComboboxPopover
        store={store()}
        aria-label="List items"
        hideOnInteractOutside={false}
      >
        {recipes.map((recipe) => (
          <Ariakit.ComboboxItem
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

/**
 * Suggestions that get the ID of their record a moment after one is active. The
 * app sets the new active ID together with the IDs of the options.
 */
function RecordSuggestions() {
  const [activeId, setActiveId] = createSignal<string | null | undefined>(null);
  const [status, setStatus] = createSignal("local");

  createEffect(activeId, (activeId) => {
    if (!activeId) return;
    const timeout = window.setTimeout(() => {
      setStatus("record");
      setActiveId(activeId.replace("local", "record"));
    }, 100);

    return () => window.clearTimeout(timeout);
  });

  return (
    <Ariakit.ComboboxProvider activeId={activeId()} setActiveId={setActiveId}>
      <Ariakit.ComboboxLabel>Records</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoComplete="both" />
      <Ariakit.ComboboxPopover aria-label="Records">
        {recipes.map((recipe) => (
          <Ariakit.ComboboxItem id={`${status()}-${recipe}`} value={recipe} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  const combobox = Ariakit.createComboboxStore();

  return (
    <>
      <Ariakit.ComboboxLabel store={combobox} class="label">
        Your favorite fruit
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        store={combobox}
        placeholder="e.g., Apple"
        class="combobox"
        autoComplete="inline"
      />
      <Ariakit.ComboboxPopover
        store={combobox}
        gutter={8}
        sameWidth
        class="popover"
      >
        <Ariakit.ComboboxItem class="combobox-item" value="Apple">
          🍎 Apple
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Grape">
          🍇 Grape
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Orange">
          🍊 Orange
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Strawberry">
          🍓 Strawberry
        </Ariakit.ComboboxItem>
        <Ariakit.ComboboxItem class="combobox-item" value="Watermelon">
          🍉 Watermelon
        </Ariakit.ComboboxItem>
      </Ariakit.ComboboxPopover>
      <DelayedResults />
      <TagPicker />
      <TagGrid />
      <ListItems />
      <RecordSuggestions />
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Available fruit</Ariakit.ComboboxLabel>
        <Ariakit.Combobox autoSelect autoComplete="both" showMinLength={2} />
        <Ariakit.ComboboxList>
          <Ariakit.ComboboxItem value="Apricot" disabled />
          <Ariakit.ComboboxItem value="Apple" />
          <Ariakit.ComboboxItem value="Pear" />
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxProvider>
    </>
  );
}
