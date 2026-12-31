import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { For, createDeferred, createMemo, createSignal } from "solid-js";

const fruits = [
  "Apple",
  "Bacon",
  "Banana",
  "Broccoli",
  "Burger",
  "Cake",
  "Candy",
  "Carrot",
  "Cherry",
  "Chocolate",
  "Cookie",
  "Cucumber",
  "Donut",
  "Fish",
  "Fries",
  "Grape",
  "Green apple",
  "Hot dog",
  "Ice cream",
  "Kiwi",
  "Lemon",
  "Lollipop",
  "Onion",
  "Orange",
  "Pasta",
  "Pineapple",
  "Pizza",
  "Potato",
  "Salad",
  "Sandwich",
  "Steak",
  "Strawberry",
  "Tomato",
  "Watermelon",
];

function getMatches(value: string) {
  return matchSorter(fruits, value, {
    baseSort: (firstItem, secondItem) =>
      firstItem.index < secondItem.index ? -1 : 1,
  });
}

interface SearchableSelectProps {
  label: string;
  matches: string[];
  searchLabel: string;
  store?: Ariakit.ComboboxStore;
}

function SearchableSelect(props: SearchableSelectProps) {
  return (
    <div>
      <Ariakit.ComboboxSelectLabel store={props.store}>
        {props.label}
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={props.store} />
      <Ariakit.ComboboxPopover
        store={props.store}
        aria-label={props.label}
        gutter={4}
        sameWidth
        class="max-h-60 overflow-auto"
      >
        <Ariakit.ComboboxInput
          store={props.store}
          autoSelect
          aria-label={props.searchLabel}
          placeholder="Search..."
        />
        <Ariakit.ComboboxList store={props.store}>
          <For each={props.matches}>
            {(value) => (
              <Ariakit.ComboboxItem
                store={props.store}
                focusOnHover
                value={value}
              />
            )}
          </For>
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </div>
  );
}

function ProviderSelect() {
  const [searchValue, setSearchValue] = createSignal("");
  const matches = createMemo(() => getMatches(searchValue()));

  return (
    <Ariakit.ComboboxProvider
      defaultSelectedValue="Apple"
      resetValueOnHide
      setValue={setSearchValue}
    >
      <SearchableSelect
        label="Provider favorite fruit"
        matches={matches()}
        searchLabel="Search provider fruits"
      />
    </Ariakit.ComboboxProvider>
  );
}

function StoreSelect() {
  const store = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
    resetValueOnHide: true,
  });
  const value = Ariakit.useStoreState(store, "value");
  const deferredValue = createDeferred(value);
  const matches = createMemo(() => getMatches(deferredValue()));

  return (
    <SearchableSelect
      label="Store favorite fruit"
      matches={matches()}
      searchLabel="Search store fruits"
      store={store}
    />
  );
}

export default function Example() {
  return (
    <main class="grid gap-8">
      <ProviderSelect />
      <StoreSelect />
    </main>
  );
}
