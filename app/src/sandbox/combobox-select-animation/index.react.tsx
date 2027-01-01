import * as Ariakit from "@ariakit/react";
import { useState } from "react";

const fruits = ["Apple", "Banana", "Grape", "Orange"];

interface AnimatedSelectProps {
  label: string;
  store?: Ariakit.ComboboxStore;
}

function AnimatedSelect({ label, store }: AnimatedSelectProps) {
  return (
    <div>
      <Ariakit.ComboboxSelectLabel store={store}>
        {label}
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={store} />
      <Ariakit.ComboboxPopover
        store={store}
        portal
        sameWidth
        unmountOnHide
        gutter={4}
        className="origin-top opacity-0 transition-[opacity,scale,translate] scale-[0.95] [translate:0_-0.5rem] data-enter:opacity-100 data-enter:scale-[1] data-enter:[translate:0]"
      >
        {fruits.map((value) => (
          <Ariakit.ComboboxItem key={value} value={value} />
        ))}
      </Ariakit.ComboboxPopover>
    </div>
  );
}

function StoreAnimatedSelect() {
  const store = Ariakit.useComboboxStore({
    defaultSelectedValue: "Apple",
    virtualFocus: true,
  });
  const mounted = Ariakit.useStoreState(store, "mounted");
  return (
    <div>
      <Ariakit.ComboboxSelectLabel store={store}>
        Store favorite fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={store} />
      {mounted && (
        <Ariakit.ComboboxPopover
          store={store}
          portal
          sameWidth
          gutter={4}
          className="origin-top opacity-0 transition-[opacity,scale,translate] scale-[0.95] [translate:0_-0.5rem] data-enter:opacity-100 data-enter:scale-[1] data-enter:[translate:0]"
        >
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      )}
    </div>
  );
}

/** A select whose popover filters the fruits and closes with an animation. */
function SearchableAnimatedSelect() {
  const [search, setSearch] = useState("");
  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div>
      <Ariakit.ComboboxProvider
        defaultSelectedValue="Apple"
        inputValue={search}
        setInputValue={setSearch}
      >
        <Ariakit.ComboboxSelectLabel>
          Searchable fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover
          portal
          sameWidth
          gutter={4}
          aria-label="Fruits"
          className="opacity-0 transition-opacity duration-300 data-enter:opacity-100"
        >
          <Ariakit.Combobox autoSelect aria-label="Search fruits" />
          <Ariakit.ComboboxList>
            {matches.map((value) => (
              <Ariakit.ComboboxItem key={value} value={value} />
            ))}
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}

interface SuggestingSelectProps {
  label: string;
  className?: string;
  hideOnClick?: () => boolean;
}

/** A select that searches for similar fruits when people select one. */
function SuggestingSelect({
  label,
  className,
  hideOnClick,
}: SuggestingSelectProps) {
  const [search, setSearch] = useState("");
  const [fruit, setFruit] = useState("Apple");
  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div>
      <Ariakit.ComboboxProvider
        selectedValue={fruit}
        setSelectedValue={(value) => {
          setFruit(value);
          setSearch("an");
        }}
        inputValue={search}
        setInputValue={setSearch}
      >
        <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover
          portal
          sameWidth
          gutter={4}
          aria-label={`${label} options`}
          className={className}
        >
          <Ariakit.Combobox autoSelect aria-label={`Search ${label}`} />
          <Ariakit.ComboboxList>
            {matches.map((value) => (
              <Ariakit.ComboboxItem
                key={value}
                value={value}
                hideOnClick={hideOnClick}
              />
            ))}
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}

/** An input that adds fruits. It stays in view when its popover closes. */
function FruitInput() {
  const [search, setSearch] = useState("");
  const [fruit, setFruit] = useState("");
  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div>
      <Ariakit.ComboboxProvider
        selectedValue={fruit}
        setSelectedValue={setFruit}
        inputValue={search}
        setInputValue={setSearch}
      >
        <Ariakit.Combobox autoSelect aria-label="Add a fruit" />
        <Ariakit.ComboboxPopover
          portal
          sameWidth
          gutter={4}
          className="opacity-0 transition-opacity duration-300 data-enter:opacity-100"
        >
          {matches.map((value) => (
            <Ariakit.ComboboxItem
              key={value}
              value={value}
              setValueOnClick={false}
              resetValueOnSelect
            />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <p role="status" aria-label="Last fruit">
        {fruit}
      </p>
    </div>
  );
}

export default function Example() {
  return (
    <main style={{ minHeight: 1_000, paddingTop: 120 }}>
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <AnimatedSelect label="Favorite fruit" />
      </Ariakit.ComboboxProvider>
      <StoreAnimatedSelect />
      <SearchableAnimatedSelect />
      <SuggestingSelect label="Plain fruit" />
      <SuggestingSelect
        label="Fading fruit"
        className="opacity-0 transition-opacity duration-300 data-enter:opacity-100"
      />
      <SuggestingSelect
        label="Open fruit"
        className="opacity-0 transition-opacity duration-300 data-enter:opacity-100"
        hideOnClick={() => false}
      />
      <FruitInput />
    </main>
  );
}
