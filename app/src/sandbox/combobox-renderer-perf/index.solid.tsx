import * as Ariakit from "@ariakit/solid";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import { createMemo, createSignal, omit, Show } from "solid-js";
import "./style.css";

interface Option {
  id: string;
  value: string;
  height: number;
}

function getItems(count: number): Option[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `option-${index + 1}`,
    value:
      index + 1 === count * 0.8 ? `Target ${index + 1}` : `Item ${index + 1}`,
    // The first window underestimates the sizes near the end. Keep sizes out of
    // item.style so the measured variant must read the rendered elements.
    height: index < 12 ? 24 : 72,
  }));
}

interface BenchmarkProps {
  count: number;
  mode: string;
  searchable: boolean;
}

function Benchmark({ count, mode, searchable }: BenchmarkProps) {
  const items = getItems(count);
  const [search, setSearch] = createSignal("");
  const matches = createMemo(() => {
    const query = search().toLowerCase();
    return items.filter((item) => item.value.toLowerCase().includes(query));
  });

  const groups = createMemo(() => {
    if (mode !== "grouped") return [];
    const result = [];
    for (let index = 0; index < matches().length; index += 50) {
      result.push({
        id: `group-${index / 50}`,
        items: matches().slice(index, index + 50),
      });
    }

    return result;
  });

  const fixed = mode === "fixed";

  return (
    <Ariakit.ComboboxProvider
      defaultItems={items}
      defaultSelectedValue="Item 1"
      resetValueOnHide
      setValue={setSearch}
    >
      <Ariakit.ComboboxSelectLabel>Choice</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect class="renderer-trigger" />
      <Ariakit.ComboboxPopover
        class="renderer-popover"
        gutter={4}
        unmountOnHide
      >
        {searchable && (
          <Ariakit.ComboboxInput
            aria-label="Search items"
            autoSelect
            class="renderer-search"
          />
        )}
        <output aria-label="Matching items">{matches().length}</output>
        <Ariakit.ComboboxList class="renderer-list" aria-label="Choices">
          {mode === "grouped" ? (
            <ComboboxRenderer items={groups()} overscan={1}>
              {(group) => (
                <ComboboxRenderer
                  {...group}
                  overscan={1}
                  render={(props) => <Ariakit.ComboboxGroup {...props} />}
                >
                  {(item) => (
                    <Ariakit.ComboboxItem
                      {...omit(item, "height")}
                      class="renderer-option"
                      style={{ ...item.style, height: item.height + "px" }}
                    />
                  )}
                </ComboboxRenderer>
              )}
            </ComboboxRenderer>
          ) : (
            <ComboboxRenderer
              items={matches()}
              itemSize={fixed ? 32 : undefined}
              overscan={1}
            >
              {(item) => (
                <Ariakit.ComboboxItem
                  {...omit(item, "height")}
                  class="renderer-option"
                  style={{
                    ...item.style,
                    height: fixed ? "32px" : item.height + "px",
                  }}
                />
              )}
            </ComboboxRenderer>
          )}
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  const [count, setCount] = createSignal(1000);
  const [mode, setMode] = createSignal("measured");
  const [searchable, setSearchable] = createSignal(false);

  return (
    <main class="combobox-renderer-benchmark">
      <h1>Combobox renderer</h1>
      <label>
        Item count
        <select
          value={count()}
          onChange={(event) => setCount(Number(event.currentTarget.value))}
        >
          <option value="1000">1,000</option>
          <option value="10000">10,000</option>
        </select>
      </label>
      <label>
        Layout
        <select
          value={mode()}
          onChange={(event) => setMode(event.currentTarget.value)}
        >
          <option value="fixed">Flat, fixed sizes</option>
          <option value="measured">Flat, measured sizes</option>
          <option value="grouped">Grouped, measured sizes</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={searchable()}
          onChange={(event) => setSearchable(event.currentTarget.checked)}
        />
        Searchable
      </label>
      <Show
        when={{ count: count(), mode: mode(), searchable: searchable() }}
        keyed
      >
        {(options) => <Benchmark {...options} />}
      </Show>
    </main>
  );
}
