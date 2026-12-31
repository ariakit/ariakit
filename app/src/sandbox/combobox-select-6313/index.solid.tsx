import * as Ariakit from "@ariakit/solid";
import { sync } from "@ariakit/store";
import { For, createMemo, createRenderEffect, createSignal } from "solid-js";

const list = ["Apple", "Banana", "Cherry", "Grape", "Lemon", "Orange"];

// The descendant layout effect runs before ComboboxProvider initializes, so
// this store-level listener exposes reentrant writes during the initial parent
// push.
function ValueFollowsHighlight() {
  const combobox = Ariakit.useComboboxContext();

  createRenderEffect(
    () => combobox,
    () => {
      if (!combobox) return;
      return sync(combobox, ["activeId"], (state) => {
        if (!state.activeId) return;
        combobox.setSelectedValue(state.activeId);
      });
    },
  );

  return null;
}

export default function Example() {
  const [searchValue, setSearchValue] = createSignal("");
  // The highlighted item should be committed during init so both stores render
  // Banana after the first paint.
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
    defaultActiveId: "Banana",
    setValue: setSearchValue,
  });
  const value = Ariakit.useStoreState(combobox, "selectedValue");

  const matches = createMemo(() => {
    const search = searchValue().toLowerCase();
    return list.filter((item) => item.toLowerCase().includes(search));
  });

  return (
    <>
      <Ariakit.ComboboxProvider store={combobox}>
        <ValueFollowsHighlight />
        <Ariakit.ComboboxSelectLabel>
          Favorite fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover gutter={4} sameWidth>
          <Ariakit.ComboboxInput
            aria-label="Search fruits"
            placeholder="Search..."
          />
          <Ariakit.ComboboxList>
            <For each={matches()}>
              {(item) => <Ariakit.ComboboxItem id={item} value={item} />}
            </For>
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <p>
        Committed value: <output>{value()}</output>
      </p>
    </>
  );
}
