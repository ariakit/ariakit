import * as Ariakit from "@ariakit/solid";
import type { ComboboxRendererItem } from "@ariakit/solid-components/combobox/combobox-renderer";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import { createMemo, createSignal, omit } from "solid-js";

const countries = [
  "Argentina",
  "Australia",
  "Austria",
  "Belgium",
  "Brazil",
  "Bulgaria",
  "Cambodia",
  "Cameroon",
  "Canada",
  "Chile",
  "China",
  "Colombia",
  "Denmark",
  "Dominica",
  "Ecuador",
  "Egypt",
  "Estonia",
  "Finland",
  "France",
  "Georgia",
  "Germany",
  "Ghana",
  "Greece",
  "Hungary",
  "Iceland",
  "India",
  "Indonesia",
  "Ireland",
  "Italy",
  "Jamaica",
  "Japan",
  "Jordan",
  "Kenya",
  "Latvia",
  "Lebanon",
  "Malaysia",
  "Mexico",
  "Morocco",
  "Nepal",
  "Netherlands",
  "Nigeria",
  "Norway",
  "Oman",
  "Pakistan",
  "Panama",
  "Peru",
  "Poland",
  "Portugal",
  "Romania",
  "Rwanda",
  "Singapore",
  "Slovakia",
  "Slovenia",
  "Spain",
  "Sweden",
  "Thailand",
  "Tunisia",
  "Turkey",
  "Uganda",
  "Ukraine",
  "Uruguay",
  "Vietnam",
  "Yemen",
  "Zambia",
] as const;

function getItem(country: string) {
  return {
    id: `country-${country.toLowerCase().replaceAll(" ", "-")}`,
    value: country,
  };
}

function groupItems(items: ReturnType<typeof getItem>[]) {
  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const label = item.value[0] ?? "";
    const group = groups.get(label) ?? [];
    group.push(item);
    groups.set(label, group);
  }

  return Array.from(groups, ([label, groupedItems]) => ({
    id: `group-${label.toLowerCase()}`,
    label,
    itemSize: 40,
    paddingStart: 32,
    items: groupedItems,
  })) satisfies ComboboxRendererItem[];
}

const defaultItems = countries.map(getItem);

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");
  const combobox = Ariakit.createComboboxStore({
    defaultItems,
    defaultSelectedValue: "",
    resetValueOnHide: true,
    get value() {
      return searchValue();
    },
    setValue: setSearchValue,
  });

  const selectedValue = Ariakit.useStoreState(combobox, "selectedValue");

  const matches = createMemo(() => {
    const query = searchValue().toLowerCase();
    const filtered = defaultItems.filter((item) =>
      item.value.toLowerCase().includes(query),
    );
    return groupItems(filtered);
  });

  return (
    <div class="flex w-64 flex-col gap-2">
      <Ariakit.ComboboxSelectLabel store={combobox}>
        Country
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox}>
        <span class="truncate">{selectedValue() || "Select a country"}</span>
        <Ariakit.ComboboxSelectArrow />
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover
        store={combobox}
        gutter={4}
        sameWidth
        style={{ "max-height": "240px", overflow: "auto" }}
      >
        <div class="sticky top-0 z-20 bg-white p-2 dark:bg-gray-700">
          <Ariakit.ComboboxInput
            store={combobox}
            autoSelect
            aria-label="Search countries"
            placeholder="Search..."
          />
        </div>
        <Ariakit.ComboboxList store={combobox}>
          <ComboboxRenderer
            store={combobox}
            items={matches()}
            gap={8}
            overscan={1}
          >
            {(group) => (
              <ComboboxRenderer
                {...omit(group, "label")}
                overscan={1}
                render={(props) => (
                  <Ariakit.ComboboxGroup {...props}>
                    <Ariakit.ComboboxGroupLabel class="sticky top-10 z-10 bg-white p-2 dark:bg-gray-700">
                      {group.label}
                    </Ariakit.ComboboxGroupLabel>
                    {props.children}
                  </Ariakit.ComboboxGroup>
                )}
              >
                {(item) => (
                  <Ariakit.ComboboxItem
                    {...omit(item, "value")}
                    value={item.value}
                  />
                )}
              </ComboboxRenderer>
            )}
          </ComboboxRenderer>
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </div>
  );
}
