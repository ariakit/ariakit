import * as Ariakit from "@ariakit/solid";
import { createSignal, flush, For } from "solid-js";

function SortMenu() {
  return (
    <Ariakit.MenuProvider defaultValues={{ sort: "popular" }}>
      <Ariakit.MenuButton class="button">
        Sort
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      <Ariakit.Menu gutter={8} class="menu">
        <Ariakit.MenuItemRadio name="sort" value="popular" class="menu-item">
          <Ariakit.MenuItemCheck />
          Popular
        </Ariakit.MenuItemRadio>
        <Ariakit.MenuItemRadio name="sort" value="newest" class="menu-item">
          <Ariakit.MenuItemCheck />
          Newest
        </Ariakit.MenuItemRadio>
        <Ariakit.MenuItemRadio name="sort" value="oldest" class="menu-item">
          <Ariakit.MenuItemCheck />
          Oldest
        </Ariakit.MenuItemRadio>
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

const orders = ["Name", "Size"];

const files = [
  { name: "Budget", size: 90 },
  { name: "Invoice", size: 20 },
  { name: "Logo", size: 40 },
  { name: "Notes", size: 10 },
];

// The checked state is controlled. The change event renders the new order at
// once, so the selected file can scroll into view in its new position. The
// output shows the value of the menu, which must match the checked state.
function FilesMenu() {
  const [order, setOrder] = createSignal("Name");
  let selectedRef: HTMLLIElement | undefined;
  const menu = Ariakit.createMenuStore({ defaultValues: { order: "Name" } });
  const menuOrder = Ariakit.useStoreState(menu, (state) => state.values.order);
  const sortedFiles = () =>
    order() === "Size" ? [...files].sort((a, b) => a.size - b.size) : files;

  return (
    <>
      <Ariakit.MenuButton store={menu} class="button">
        Files
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} class="menu">
        {orders.map((value) => (
          <Ariakit.MenuItemRadio
            name="order"
            value={value}
            checked={order() === value}
            onChange={() => {
              setOrder(value);
              flush();
              selectedRef?.scrollIntoView({ block: "nearest" });
            }}
            class="menu-item"
          >
            <Ariakit.MenuItemCheck />
            {value}
          </Ariakit.MenuItemRadio>
        ))}
      </Ariakit.Menu>
      <output aria-label="Menu order">{menuOrder()}</output>
      <ul class="h-12 overflow-y-auto">
        <For each={sortedFiles()}>
          {(file) => {
            const selected = file.name === "Budget";

            return (
              <li
                ref={(element) => {
                  if (selected) {
                    selectedRef = element;
                  }
                }}
                aria-current={selected ? "true" : undefined}
              >
                {file.name}
              </li>
            );
          }}
        </For>
      </ul>
    </>
  );
}

const layouts = ["List", "Board"];

// The menu keeps the checked state. The change event renders the page at once,
// before the menu gets the new value.
function LayoutMenu() {
  const [layout, setLayout] = createSignal("List");

  return (
    <Ariakit.MenuProvider defaultValues={{ layout: "List" }}>
      <Ariakit.MenuButton class="button">Layout: {layout()}</Ariakit.MenuButton>
      <Ariakit.Menu class="menu">
        {layouts.map((value) => (
          <Ariakit.MenuItemRadio
            name="layout"
            value={value}
            onChange={() => {
              setLayout(value);
              flush();
            }}
            class="menu-item"
          >
            <Ariakit.MenuItemCheck />
            {value}
          </Ariakit.MenuItemRadio>
        ))}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

export default function Example() {
  return (
    <>
      <SortMenu />
      <FilesMenu />
      <LayoutMenu />
    </>
  );
}
