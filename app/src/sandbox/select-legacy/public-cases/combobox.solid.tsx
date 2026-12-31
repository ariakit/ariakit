import * as Ariakit from "@ariakit/solid";
import { SelectRenderer } from "@ariakit/solid-components/select/select-renderer";
import { createMemo, For, omit, createSignal } from "solid-js";

const searchableFoods = [
  "Apple",
  "Banana",
  "Cake",
  "Cherry",
  "Chocolate",
  "Fish",
  "Grape",
  "Green apple",
  "Onion",
  "Pasta",
] as const;

function getMatches(value: string, items: readonly string[] = searchableFoods) {
  const query = value.toLowerCase();
  return items.filter((item) => item.toLowerCase().includes(query));
}

interface SearchableItemsProps {
  matches: readonly string[];
}

function SearchableItems(props: SearchableItemsProps) {
  return (
    <>
      <For each={props.matches}>
        {(value) => (
          <Ariakit.SelectItem
            value={value}
            render={(props) => <Ariakit.ComboboxItem {...props} focusOnHover />}
          />
        )}
      </For>
    </>
  );
}

export function LegacyPublicSelectComboboxCase() {
  const [searchValue, setSearchValue] = createSignal("");
  const matches = createMemo(() => getMatches(searchValue()));

  return (
    <Ariakit.ComboboxProvider resetValueOnHide setValue={setSearchValue}>
      <Ariakit.SelectProvider defaultValue="Apple">
        <Ariakit.SelectLabel>
          Provider searchable favorite fruit
        </Ariakit.SelectLabel>
        <Ariakit.Select />
        <Ariakit.SelectPopover gutter={4} sameWidth>
          <Ariakit.Combobox autoSelect placeholder="Search provider foods" />
          <Ariakit.ComboboxList>
            <SearchableItems matches={matches()} />
          </Ariakit.ComboboxList>
        </Ariakit.SelectPopover>
      </Ariakit.SelectProvider>
    </Ariakit.ComboboxProvider>
  );
}

export function LegacyPublicSelectComboboxStoreCase() {
  const combobox = Ariakit.createComboboxStore({ resetValueOnHide: true });
  const select = Ariakit.createSelectStore({
    combobox,
    defaultValue: "Apple",
  });
  const searchValue = Ariakit.useStoreState(combobox, "value");
  const matches = createMemo(() => getMatches(searchValue()));

  return (
    <>
      <Ariakit.SelectLabel store={select}>
        Store searchable favorite fruit
      </Ariakit.SelectLabel>
      <Ariakit.Select store={select} />
      <Ariakit.SelectPopover store={select} gutter={4} sameWidth>
        <Ariakit.Combobox
          store={combobox}
          autoSelect
          placeholder="Search store foods"
        />
        <Ariakit.ComboboxList store={combobox}>
          <For each={matches()}>
            {(value) => (
              <Ariakit.ComboboxItem
                focusOnHover
                render={(props) => (
                  <Ariakit.SelectItem {...props} store={select} value={value} />
                )}
              />
            )}
          </For>
        </Ariakit.ComboboxList>
      </Ariakit.SelectPopover>
    </>
  );
}

const countries = [
  "Argentina",
  "Australia",
  "Austria",
  "Belgium",
  "Brazil",
  "Canada",
  "Chile",
  "China",
  "Colombia",
  "Denmark",
  "Dominica",
  "Ecuador",
  "Egypt",
  "Finland",
  "France",
  "Germany",
  "Greece",
  "India",
  "Indonesia",
  "Ireland",
  "Italy",
  "Jamaica",
  "Japan",
  "Mexico",
  "Morocco",
  "Netherlands",
  "Norway",
  "Peru",
  "Poland",
  "Portugal",
  "Spain",
  "Sweden",
  "Switzerland",
  "Thailand",
  "United Kingdom",
  "United States",
] as const;

const countryItems = countries.map((value) => ({
  id: `legacy-public-country-${value.toLowerCase().replaceAll(" ", "-")}`,
  value,
}));

export function LegacyPublicSelectComboboxVirtualizedCase() {
  const [searchValue, setSearchValue] = createSignal("");
  const combobox = Ariakit.createComboboxStore({
    defaultItems: countryItems,
    resetValueOnHide: true,
    get value() {
      return searchValue();
    },
    setValue: setSearchValue,
  });

  const select = Ariakit.createSelectStore({
    combobox,
    defaultItems: countryItems,
    defaultValue: "",
  });

  const matches = createMemo(() => {
    return countryItems.filter((item) =>
      item.value.toLowerCase().includes(searchValue().toLowerCase()),
    );
  });

  const selectValue = Ariakit.useStoreState(select, "value");

  return (
    <>
      <Ariakit.SelectLabel store={select}>
        Virtualized legacy country
      </Ariakit.SelectLabel>
      <Ariakit.Select store={select}>
        {selectValue() || "Select a country"}
      </Ariakit.Select>
      <Ariakit.SelectPopover store={select} gutter={4} sameWidth>
        <Ariakit.Combobox
          store={combobox}
          autoSelect
          placeholder="Search virtual countries"
        />
        <Ariakit.ComboboxList
          store={combobox}
          style={{ "max-height": "120px" }}
        >
          <SelectRenderer store={select} items={matches()} itemSize={32}>
            {(item) => (
              <Ariakit.ComboboxItem
                {...omit(item, "value")}
                render={(props) => (
                  <Ariakit.SelectItem {...props} value={item.value} />
                )}
              >
                {item.value}
              </Ariakit.ComboboxItem>
            )}
          </SelectRenderer>
        </Ariakit.ComboboxList>
      </Ariakit.SelectPopover>
    </>
  );
}

const branches = ["main", "0.10-stable", "fabric-focus-blur", "gh-pages"];
const tags = ["v18.2.0", "v18.1.0", "v18.0.0"];

interface TabbedSelectProps {
  label: string;
  manual?: boolean;
}

function TabbedSelect({ label, manual }: TabbedSelectProps) {
  const [searchValue, setSearchValue] = createSignal("");
  const [tab, setTab] = createSignal<"branches" | "tags">("branches");
  const matches = createMemo(() =>
    getMatches(searchValue(), tab() === "branches" ? branches : tags),
  );

  return (
    <Ariakit.ComboboxProvider resetValueOnHide setValue={setSearchValue}>
      <Ariakit.SelectProvider virtualFocus defaultValue="main">
        <Ariakit.SelectLabel>{label}</Ariakit.SelectLabel>
        <Ariakit.Select />
        <Ariakit.SelectPopover gutter={4} unmountOnHide>
          <Ariakit.Combobox autoSelect placeholder="Find a branch or tag" />
          <Ariakit.TabProvider
            selectedId={tab()}
            setSelectedId={(id) => {
              if (id === "branches" || id === "tags") {
                setTab(id);
              }
            }}
            selectOnMove={!manual}
          >
            <Ariakit.TabList>
              <Ariakit.Tab id="branches">Branches</Ariakit.Tab>
              <Ariakit.Tab id="tags">Tags</Ariakit.Tab>
            </Ariakit.TabList>
            <Ariakit.TabPanel tabId={tab()}>
              <Ariakit.ComboboxList>
                <For each={matches()}>
                  {(value) => (
                    <Ariakit.SelectItem
                      value={value}
                      render={(props) => <Ariakit.ComboboxItem {...props} />}
                    />
                  )}
                </For>
              </Ariakit.ComboboxList>
            </Ariakit.TabPanel>
          </Ariakit.TabProvider>
        </Ariakit.SelectPopover>
      </Ariakit.SelectProvider>
    </Ariakit.ComboboxProvider>
  );
}

export function LegacyPublicSelectComboboxTabCase() {
  return <TabbedSelect label="Legacy select with combobox and tab" />;
}

export function LegacyPublicSelectComboboxTabManualCase() {
  return (
    <TabbedSelect label="Legacy select with combobox and manual tab" manual />
  );
}

export function LegacyPublicSelectComboboxFocusWithinCase() {
  const combobox = Ariakit.createComboboxStore({ resetValueOnHide: true });
  const select = Ariakit.createSelectStore({
    combobox,
    defaultValue: "Apple",
  });
  const [popoverFocused, setPopoverFocused] = createSignal(false);
  const searchValue = Ariakit.useStoreState(combobox, "value");
  const matches = createMemo(() => getMatches(searchValue()));
  const showCancel = () => popoverFocused() || searchValue() !== "";

  return (
    <div role="group" class={popoverFocused() ? "focus-within" : undefined}>
      <Ariakit.SelectLabel store={select}>
        Focus-within favorite fruit
      </Ariakit.SelectLabel>
      <Ariakit.Select store={select} />
      <Ariakit.SelectPopover
        store={select}
        portal
        gutter={4}
        sameWidth
        onFocusIn={() => setPopoverFocused(true)}
        onFocusOut={() => setPopoverFocused(false)}
      >
        <Ariakit.Combobox
          store={combobox}
          autoSelect
          placeholder="Search focus-within foods"
        />
        <Ariakit.ComboboxCancel
          store={combobox}
          data-visible={showCancel() ? "" : undefined}
        />
        <Ariakit.ComboboxList store={combobox}>
          <For each={matches()}>
            {(value) => (
              <Ariakit.ComboboxItem
                focusOnHover
                render={(props) => (
                  <Ariakit.SelectItem {...props} store={select} value={value} />
                )}
              />
            )}
          </For>
        </Ariakit.ComboboxList>
      </Ariakit.SelectPopover>
    </div>
  );
}
