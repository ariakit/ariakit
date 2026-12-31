import * as Ariakit from "@ariakit/solid";
import { For, createMemo, createSignal } from "solid-js";

const foods = [
  "Apple",
  "Bacon",
  "Banana",
  "Burger",
  "Cake",
  "Candy",
  "Cherry",
  "Chocolate",
  "Cookie",
  "Donut",
  "Fish",
  "Fries",
  "Grape",
  "Green apple",
  "Hot dog",
  "Ice cream",
  "Kiwi",
  "Lemon",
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

export default function Example() {
  const [wrapperFocused, setWrapperFocused] = createSignal(false);
  const store = Ariakit.createComboboxStore({
    defaultSelectedValue: "Cookie",
    resetValueOnHide: true,
  });
  const searchValue = Ariakit.useStoreState(store, "value");
  const mounted = Ariakit.useStoreState(store, "mounted");
  const [popoverFocused, setPopoverFocused] = createSignal(false);

  const matches = createMemo(() =>
    foods.filter((value) =>
      value.toLowerCase().includes(searchValue().toLowerCase()),
    ),
  );

  const showCancel = createMemo(() => popoverFocused() || searchValue() !== "");

  return (
    <>
      <div
        role="group"
        class={
          wrapperFocused() || popoverFocused() ? "focus-within" : undefined
        }
        onFocusIn={() => setWrapperFocused(true)}
        onFocusOut={() => setWrapperFocused(false)}
      >
        <Ariakit.ComboboxSelectLabel store={store}>
          Favorite fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect store={store} />
        {mounted() && (
          <Ariakit.ComboboxPopover
            store={store}
            portal
            gutter={4}
            sameWidth
            onFocusIn={() => setPopoverFocused(true)}
            onFocusOut={() => setPopoverFocused(false)}
          >
            <Ariakit.ComboboxInput
              store={store}
              autoSelect
              placeholder="Search..."
            />
            <Ariakit.ComboboxCancel
              store={store}
              data-visible={showCancel() ? "" : undefined}
            />
            <Ariakit.ComboboxList store={store}>
              <For each={matches()}>
                {(value) => (
                  <Ariakit.ComboboxItem
                    store={store}
                    focusOnHover
                    value={value}
                  >
                    <Ariakit.ComboboxItemValue value={value} />
                  </Ariakit.ComboboxItem>
                )}
              </For>
            </Ariakit.ComboboxList>
          </Ariakit.ComboboxPopover>
        )}
      </div>
      <button type="button">External button</button>
    </>
  );
}
