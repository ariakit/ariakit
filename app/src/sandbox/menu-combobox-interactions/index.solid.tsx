import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createSignal, createMemo, createDeferred, For } from "solid-js";
import list from "./list.ts";

function getMatches(value: string) {
  return matchSorter(list, value, {
    baseSort: (firstItem, secondItem) =>
      firstItem.index < secondItem.index ? -1 : 1,
  });
}

interface MenuComboboxProps {
  buttonLabel: string;
  combobox?: Ariakit.ComboboxStore;
  matches: string[];
  menu?: Ariakit.MenuStore;
  searchLabel: string;
}

function MenuCombobox(props: MenuComboboxProps) {
  return (
    <>
      <Ariakit.MenuButton store={props.menu} class="button">
        {props.buttonLabel}
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      <Ariakit.Menu store={props.menu} class="menu">
        <Ariakit.MenuArrow />
        <Ariakit.Combobox
          store={props.combobox}
          autoSelect
          aria-label={props.searchLabel}
          placeholder="Search..."
          class="combobox"
        />
        <Ariakit.ComboboxList store={props.combobox} class="combobox-list">
          <For each={props.matches}>
            {(value) => (
              <Ariakit.ComboboxItem
                store={props.combobox}
                value={value}
                focusOnHover
                setValueOnClick={false}
                class="menu-item"
              />
            )}
          </For>
        </Ariakit.ComboboxList>
      </Ariakit.Menu>
    </>
  );
}

function ProviderMenu() {
  const [searchValue, setSearchValue] = createSignal("");

  const matches = createMemo(() => getMatches(searchValue()));

  return (
    <Ariakit.ComboboxProvider resetValueOnHide setValue={setSearchValue}>
      <Ariakit.MenuProvider>
        <MenuCombobox
          buttonLabel="Provider Add block"
          matches={matches()}
          searchLabel="Search provider blocks"
        />
      </Ariakit.MenuProvider>
    </Ariakit.ComboboxProvider>
  );
}

function StoreMenu() {
  const combobox = Ariakit.createComboboxStore({ resetValueOnHide: true });
  const menu = Ariakit.createMenuStore({ combobox });
  const value = Ariakit.useStoreState(combobox, "value");
  const deferredValue = createDeferred(value);
  const matches = createMemo(() => getMatches(deferredValue()));

  return (
    <MenuCombobox
      buttonLabel="Store Add block"
      combobox={combobox}
      matches={matches()}
      menu={menu}
      searchLabel="Search store blocks"
    />
  );
}

export default function Example() {
  return (
    <main class="min-h-[200vh] space-y-4">
      <ProviderMenu />
      <StoreMenu />
    </main>
  );
}
