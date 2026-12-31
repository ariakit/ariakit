import * as Ariakit from "@ariakit/solid";
import { For, Show, createMemo, createSignal } from "solid-js";
import { branches, tags } from "./data.ts";

interface TabbedSelectProps {
  label: string;
  manual?: boolean;
  searchable?: boolean;
}

interface TabData {
  branches: string[];
  tags: string[];
}

function TabbedSelect({ label, manual, searchable }: TabbedSelectProps) {
  const [data, setData] = createSignal<TabData>({
    branches: [...branches],
    tags: [...tags],
  });
  const [searchValue, setSearchValue] = createSignal("");
  const [selectedValue, setSelectedValue] = createSignal("main");
  const [tab, setTab] = createSignal<"branches" | "tags">("branches");
  const values = createMemo(() => data()[tab()]);

  const matches = createMemo(() =>
    values().filter((value) =>
      value.toLowerCase().includes(searchValue().toLowerCase()),
    ),
  );

  const canCreateBranch = createMemo(
    () =>
      searchable &&
      tab() === "branches" &&
      !!searchValue() &&
      !matches().includes(searchValue()),
  );

  return (
    <Ariakit.ComboboxProvider
      resetValueOnHide={searchable}
      selectedValue={selectedValue()}
      setSelectedValue={setSelectedValue}
      virtualFocus={searchable}
      setValue={setSearchValue}
    >
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover
        gutter={4}
        unmountOnHide
        class="ak-popup ak-popup-enter ak-elevation-1 ak-popover z-50 flex max-h-80 flex-col overflow-clip"
      >
        {searchable && (
          <Ariakit.Combobox autoSelect placeholder="Find a branch or tag" />
        )}
        <Ariakit.TabProvider
          selectedId={tab()}
          setSelectedId={(id) => {
            if (id === "branches" || id === "tags") {
              setTab(id);
            }
          }}
          selectOnMove={!manual}
        >
          <Ariakit.TabList class="ak-tab-list ak-tab-border ak-popup-cover flex flex-none overflow-x-auto">
            <Ariakit.Tab id="branches">Branches</Ariakit.Tab>
            <Ariakit.Tab id="tags">Tags</Ariakit.Tab>
          </Ariakit.TabList>
          <Show keyed when={tab()}>
            {(id) => (
              <Ariakit.TabPanel
                tabId={id}
                class="ak-tab-panel ak-popup-layer ak-popup-cover flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <Ariakit.ComboboxList class="ak-popup-cover ak-popup-scroll min-h-0 flex-1 overflow-auto overscroll-contain outline-none">
                  <For each={matches()}>
                    {(value) => (
                      <Ariakit.ComboboxItem
                        value={value}
                        autoFocus={value === selectedValue()}
                        class="ak-option"
                      />
                    )}
                  </For>
                  {canCreateBranch() && (
                    <Ariakit.ComboboxItem
                      value={searchValue()}
                      class="ak-option"
                      onClick={() => {
                        setData((data) => ({
                          ...data,
                          branches: [...data.branches, searchValue()],
                        }));
                      }}
                    >
                      Create branch <strong>{searchValue()}</strong> from{" "}
                      <strong>{selectedValue()}</strong>
                    </Ariakit.ComboboxItem>
                  )}
                </Ariakit.ComboboxList>
              </Ariakit.TabPanel>
            )}
          </Show>
        </Ariakit.TabProvider>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <main class="grid gap-8">
      <TabbedSelect label="Select with Tab" />
      <TabbedSelect label="Select with Combobox and Tab" searchable />
      <TabbedSelect label="Select with manual Tab" manual />
      <TabbedSelect
        label="Select with Combobox and manual Tab"
        manual
        searchable
      />
    </main>
  );
}
