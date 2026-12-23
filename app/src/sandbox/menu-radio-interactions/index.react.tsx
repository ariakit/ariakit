import * as Ariakit from "@ariakit/react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

function SortMenu() {
  return (
    <Ariakit.MenuProvider defaultValues={{ sort: "popular" }}>
      <Ariakit.MenuButton className="button">
        Sort
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      <Ariakit.Menu gutter={8} className="menu">
        <Ariakit.MenuItemRadio
          name="sort"
          value="popular"
          className="menu-item"
        >
          <Ariakit.MenuItemCheck />
          Popular
        </Ariakit.MenuItemRadio>
        <Ariakit.MenuItemRadio name="sort" value="newest" className="menu-item">
          <Ariakit.MenuItemCheck />
          Newest
        </Ariakit.MenuItemRadio>
        <Ariakit.MenuItemRadio name="sort" value="oldest" className="menu-item">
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
  const [order, setOrder] = useState("Name");
  const selectedRef = useRef<HTMLLIElement>(null);
  const menu = Ariakit.useMenuStore({ defaultValues: { order: "Name" } });
  const menuOrder = Ariakit.useStoreState(menu, (state) => state.values.order);
  const sortedFiles =
    order === "Size" ? [...files].sort((a, b) => a.size - b.size) : files;
  return (
    <>
      <Ariakit.MenuButton store={menu} className="button">
        Files
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} className="menu">
        {orders.map((value) => (
          <Ariakit.MenuItemRadio
            key={value}
            name="order"
            value={value}
            checked={order === value}
            onChange={() => {
              flushSync(() => setOrder(value));
              selectedRef.current?.scrollIntoView({ block: "nearest" });
            }}
            className="menu-item"
          >
            <Ariakit.MenuItemCheck />
            {value}
          </Ariakit.MenuItemRadio>
        ))}
      </Ariakit.Menu>
      <output aria-label="Menu order">{menuOrder}</output>
      <ul className="h-12 overflow-y-auto">
        {sortedFiles.map((file) => {
          const selected = file.name === "Budget";
          return (
            <li
              key={file.name}
              ref={selected ? selectedRef : undefined}
              aria-current={selected || undefined}
            >
              {file.name}
            </li>
          );
        })}
      </ul>
    </>
  );
}

const layouts = ["List", "Board"];

// The menu keeps the checked state. The change event renders the page at once,
// before the menu gets the new value.
function LayoutMenu() {
  const [layout, setLayout] = useState("List");
  return (
    <Ariakit.MenuProvider defaultValues={{ layout: "List" }}>
      <Ariakit.MenuButton className="button">
        Layout: {layout}
      </Ariakit.MenuButton>
      <Ariakit.Menu className="menu">
        {layouts.map((value) => (
          <Ariakit.MenuItemRadio
            key={value}
            name="layout"
            value={value}
            onChange={() => flushSync(() => setLayout(value))}
            className="menu-item"
          >
            <Ariakit.MenuItemCheck />
            {value}
          </Ariakit.MenuItemRadio>
        ))}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

const recentOptions = [
  { name: "view", value: "Chart" },
  { name: "theme", value: "Light" },
  { name: "view", value: "Table" },
  { name: "theme", value: "Dark" },
];

// The app controls the view, and the menu keeps the theme. The change event
// moves the picked option to the top at once. The items are keyed by position,
// so the picked item gets the props of another option before the values change.
function OptionsMenu() {
  const [options, setOptions] = useState(recentOptions);
  const [view, setView] = useState("Table");
  const pickOption = (option: (typeof options)[number]) => {
    if (option.name === "view") {
      setView(option.value);
    }
    setOptions([option, ...options.filter((item) => item !== option)]);
  };
  return (
    <Ariakit.MenuProvider defaultValues={{ theme: "Light" }}>
      <Ariakit.MenuButton className="button">Options</Ariakit.MenuButton>
      <Ariakit.Menu className="menu">
        {options.map((option, index) => (
          <Ariakit.MenuItemRadio
            key={index}
            name={option.name}
            value={option.value}
            checked={option.name === "view" ? option.value === view : undefined}
            onChange={() => flushSync(() => pickOption(option))}
            className="menu-item"
          >
            <Ariakit.MenuItemCheck />
            {option.value}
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
      <OptionsMenu />
    </>
  );
}
