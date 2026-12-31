import * as Ariakit from "@ariakit/solid";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import type { ComboboxStoreItem } from "@ariakit/solid-components/combobox/combobox-store";
import { SelectRenderer } from "@ariakit/solid-components/select/select-renderer";
import type { SelectStoreItem } from "@ariakit/solid-components/select/select-store";
import { createSignal, For, untrack, omit } from "solid-js";

const countries = [
  { value: "Brazil", flag: "🇧🇷" },
  { value: "Citrus", flag: "" },
  { value: "Canada", flag: "🇨🇦" },
  { value: "Japan", flag: "🇯🇵" },
  { value: "Mexico", flag: "🇲🇽" },
];

const fruits = [
  { id: "apple", value: "Apple" },
  { id: "banana", value: "Banana" },
  { id: "orange", value: "Orange" },
] satisfies ComboboxStoreItem[] & SelectStoreItem[];

function getTypeaheadText(value: string, useAliases: boolean) {
  if (value === "Citrus") return "";
  if (useAliases && value === "Canada") return "Dominion";
  return value;
}

interface CountryFixtureProps {
  label: string;
  useAliases: boolean;
}

function ComboboxCountryFixture(props: CountryFixtureProps) {
  return (
    <Ariakit.ComboboxProvider defaultSelectedValue="Brazil">
      <Ariakit.ComboboxSelectLabel>{props.label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover gutter={4} sameWidth>
        {countries.map((country) => (
          <Ariakit.ComboboxItem
            typeaheadText={getTypeaheadText(country.value, props.useAliases)}
            value={country.value}
          >
            <span aria-hidden="true">{country.flag}</span> {country.value}
          </Ariakit.ComboboxItem>
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function SelectCountryFixture(props: CountryFixtureProps) {
  return (
    <Ariakit.SelectProvider defaultValue="Brazil">
      <Ariakit.SelectLabel>{props.label}</Ariakit.SelectLabel>
      <Ariakit.Select />
      <Ariakit.SelectPopover gutter={4} sameWidth>
        {countries.map((country) => (
          <Ariakit.SelectItem
            typeaheadText={getTypeaheadText(country.value, props.useAliases)}
            value={country.value}
          >
            <span aria-hidden="true">{country.flag}</span> {country.value}
          </Ariakit.SelectItem>
        ))}
      </Ariakit.SelectPopover>
    </Ariakit.SelectProvider>
  );
}

interface LateItemsFixtureProps {
  label: string;
  renderer?: boolean;
}

function ComboboxLateItemsFixture({ label, renderer }: LateItemsFixtureProps) {
  const [items, setItems] = createSignal<ComboboxStoreItem[]>([]);
  const [value, setValue] = createSignal("Orange");
  let selectRef: HTMLButtonElement | null = null;

  const select = Ariakit.createComboboxStore({
    get items() {
      return items();
    },
    setItems,
    get selectedValue() {
      return value();
    },
    setSelectedValue: setValue,
  });

  const activeId = Ariakit.useStoreState(select, "activeId");

  const loadOptions = () => {
    setItems(fruits);
    selectRef?.focus();
  };

  return (
    <section>
      <h2>{label}</h2>
      <button type="button" onClick={loadOptions}>
        Load {label.toLowerCase()} options
      </button>
      <Ariakit.ComboboxSelectLabel store={select}>
        {label}
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect
        ref={(node) => {
          selectRef = node;
        }}
        store={select}
      >
        {value()}
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover store={select} unmountOnHide={!renderer}>
        {renderer ? (
          <ComboboxRenderer<ComboboxStoreItem> store={select} items={items()}>
            {(item) => (
              <Ariakit.ComboboxItem
                value={item.value}
                {...omit(item, "value")}
              />
            )}
          </ComboboxRenderer>
        ) : (
          <For each={items()} keyed={(item) => item.id}>
            {(item) => {
              const id = untrack(() => item().id);
              return <Ariakit.ComboboxItem id={id} value={item().value} />;
            }}
          </For>
        )}
      </Ariakit.ComboboxPopover>
      <p>
        Active item:{" "}
        <output aria-label={`${label} active item`}>
          {activeId() ?? "null"}
        </output>
      </p>
    </section>
  );
}

function SelectLateItemsFixture({ label, renderer }: LateItemsFixtureProps) {
  const [items, setItems] = createSignal<SelectStoreItem[]>([]);
  const [value, setValue] = createSignal("Orange");
  let selectRef: HTMLButtonElement | null = null;

  const select = Ariakit.createSelectStore({
    get items() {
      return items();
    },
    setItems,
    get value() {
      return value();
    },
    setValue,
  });

  const activeId = Ariakit.useStoreState(select, "activeId");

  const loadOptions = () => {
    setItems(fruits);
    selectRef?.focus();
  };

  return (
    <section>
      <h2>{label}</h2>
      <button type="button" onClick={loadOptions}>
        Load {label.toLowerCase()} options
      </button>
      <Ariakit.SelectLabel store={select}>{label}</Ariakit.SelectLabel>
      <Ariakit.Select
        ref={(node) => {
          selectRef = node;
        }}
        store={select}
      >
        {value()}
      </Ariakit.Select>
      <Ariakit.SelectPopover store={select} unmountOnHide={!renderer}>
        {renderer ? (
          <SelectRenderer<SelectStoreItem> store={select} items={items()}>
            {(item) => (
              <Ariakit.SelectItem value={item.value} {...omit(item, "value")} />
            )}
          </SelectRenderer>
        ) : (
          <For each={items()} keyed={(item) => item.id}>
            {(item) => {
              const id = untrack(() => item().id);
              return <Ariakit.SelectItem id={id} value={item().value} />;
            }}
          </For>
        )}
      </Ariakit.SelectPopover>
      <p>
        Active item:{" "}
        <output aria-label={`${label} active item`}>
          {activeId() ?? "null"}
        </output>
      </p>
    </section>
  );
}

export default function Example() {
  const [useAliases, setUseAliases] = createSignal(false);

  return (
    <>
      <ComboboxCountryFixture label="Country" useAliases={useAliases()} />
      <button type="button" onClick={() => setUseAliases(true)}>
        Use country aliases
      </button>
      <ComboboxLateItemsFixture label="Fruit" />
      <ComboboxLateItemsFixture label="Rendered fruit" renderer />
      <SelectCountryFixture
        label="Legacy Select country"
        useAliases={useAliases()}
      />
      <SelectLateItemsFixture label="Legacy Select fruit" />
      <SelectLateItemsFixture label="Legacy Select rendered fruit" renderer />
    </>
  );
}
