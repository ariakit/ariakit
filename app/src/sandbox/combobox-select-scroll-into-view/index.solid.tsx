import * as Ariakit from "@ariakit/solid";
import { For, createEffect, createMemo, createSignal } from "solid-js";

const items = Array.from({ length: 30 }, (_, index) => `Item ${index + 1}`);
const selectedValue = "Item 24";
const foods = [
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
const foodItems = foods.map((value) => ({
  id: `food-${value.toLowerCase().replaceAll(" ", "-")}`,
  value,
}));

interface FixtureProps {
  label: string;
  lateItems?: boolean;
}

function Fixture({ label, lateItems }: FixtureProps) {
  const [open, setOpenState] = createSignal(false);
  const [showLateItems, setShowLateItems] = createSignal(false);

  createEffect(open, (isOpen) => {
    if (!lateItems) return;
    if (!isOpen) return;
    const timeout = window.setTimeout(() => setShowLateItems(true), 750);
    return () => window.clearTimeout(timeout);
  });

  const setOpen = (nextOpen: boolean) => {
    setOpenState(nextOpen);
    if (!nextOpen) {
      setShowLateItems(false);
    }
  };

  const renderedItems = createMemo(() =>
    lateItems && !showLateItems() ? items.slice(0, 4) : items,
  );

  return (
    <Ariakit.ComboboxProvider
      setOpen={setOpen}
      defaultSelectedValue={selectedValue}
    >
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect style={{ display: "block" }} />
      <Ariakit.ComboboxPopover
        unmountOnHide
        gutter={4}
        sameWidth
        aria-label={`${label} options`}
        style={{
          background: "white",
          border: "1px solid gray",
          "max-height": "120px",
          overflow: "auto",
        }}
      >
        <For each={renderedItems()}>
          {(item) => (
            <Ariakit.ComboboxItem
              value={item}
              style={{ display: "block", padding: "4px 8px" }}
            />
          )}
        </For>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function SearchableSelect() {
  const [searchValue, setSearchValue] = createSignal("");
  const store = Ariakit.createComboboxStore({
    defaultItems: foodItems,
    defaultSelectedValue: "Apple",
    resetValueOnHide: true,
    get value() {
      return searchValue();
    },
    setValue: setSearchValue,
  });

  const matches = createMemo(() => {
    const query = searchValue().toLowerCase();

    return foodItems
      .filter((item) => item.value.toLowerCase().includes(query))
      .sort((firstItem, secondItem) => {
        const firstStartsWithQuery = firstItem.value
          .toLowerCase()
          .startsWith(query);
        const secondStartsWithQuery = secondItem.value
          .toLowerCase()
          .startsWith(query);
        if (firstStartsWithQuery === secondStartsWithQuery) return 0;

        return firstStartsWithQuery ? -1 : 1;
      });
  });

  return (
    <>
      <Ariakit.ComboboxSelectLabel store={store}>
        Searchable favorite fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={store} />
      <Ariakit.ComboboxPopover
        store={store}
        aria-label="Searchable favorite fruit options"
        gutter={4}
        sameWidth
        style={{ "max-height": "160px", overflow: "auto" }}
      >
        <Ariakit.ComboboxInput
          store={store}
          autoSelect="always"
          aria-label="Search fruits"
          placeholder="Search..."
        />
        <Ariakit.ComboboxList store={store}>
          <For each={matches()}>
            {(item) => (
              <Ariakit.ComboboxItem
                store={store}

                id={item.id}
                value={item.value}
                style={{ display: "block", padding: "4px 8px" }}
              />
            )}
          </For>
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </>
  );
}

const foodGroups = [
  ["Fruits & Vegetables", ["Apple", "Banana", "Grape", "Orange"]],
  ["Dairy", ["Milk", "Cheese", "Yogurt"]],
  ["Beverages", ["Water", "Juice", "Soda"]],
  ["Snacks", ["Chips", "Nuts", "Candy"]],
] as const;

function GroupedSelect() {
  return (
    <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
      <Ariakit.ComboboxSelectLabel>
        Grouped favorite food
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover
        gutter={4}
        sameWidth
        style={{ "max-height": "120px", overflow: "auto" }}
      >
        {foodGroups.map(([label, groupItems]) => (
          <Ariakit.ComboboxGroup>
            <Ariakit.ComboboxGroupLabel
              style={{ padding: "8px", "scroll-margin-top": "40px" }}
            >
              {label}
            </Ariakit.ComboboxGroupLabel>
            {groupItems.map((value) => (
              <Ariakit.ComboboxItem
                value={value}
                style={{ display: "block", padding: "4px 8px" }}
              />
            ))}
          </Ariakit.ComboboxGroup>
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <main style={{ "min-height": "1000px" }}>
      <Fixture label="Pointer race" />
      <Fixture label="Late items" lateItems />
      <SearchableSelect />
      <GroupedSelect />
    </main>
  );
}
