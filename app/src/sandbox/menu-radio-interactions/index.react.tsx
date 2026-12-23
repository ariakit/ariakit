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

// TODO: Use checked and onChange on each item again when this issue is fixed:
// https://github.com/ariakit/ariakit/issues/9021
// The menu values are controlled. Their change renders the new order at once,
// so the selected file can scroll into view in its new position.
function FilesMenu() {
  const [order, setOrder] = useState("Name");
  const selectedRef = useRef<HTMLLIElement>(null);
  const menu = Ariakit.useMenuStore({
    values: { order },
    setValues(values) {
      flushSync(() => setOrder(values.order));
      selectedRef.current?.scrollIntoView({ block: "nearest" });
    },
  });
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

// TODO: Use defaultValues and onChange on each item again when this issue is
// fixed: https://github.com/ariakit/ariakit/issues/9021
function LayoutMenu() {
  const [layout, setLayout] = useState("List");
  return (
    <Ariakit.MenuProvider
      values={{ layout }}
      setValues={(values) => flushSync(() => setLayout(values.layout))}
    >
      <Ariakit.MenuButton className="button">
        Layout: {layout}
      </Ariakit.MenuButton>
      <Ariakit.Menu className="menu">
        {layouts.map((value) => (
          <Ariakit.MenuItemRadio
            key={value}
            name="layout"
            value={value}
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

// TODO: Use checked, defaultValues, and flushSync in onChange again when this
// issue is fixed: https://github.com/ariakit/ariakit/issues/9021
function OptionsMenu() {
  const [options, setOptions] = useState(recentOptions);
  const [values, setValues] = useState({ view: "Table", theme: "Light" });
  const moveToTop = (option: (typeof options)[number]) => {
    setOptions([option, ...options.filter((item) => item !== option)]);
  };
  return (
    <Ariakit.MenuProvider
      values={values}
      setValues={(v: typeof values) => flushSync(() => setValues(v))}
    >
      <Ariakit.MenuButton className="button">Options</Ariakit.MenuButton>
      <Ariakit.Menu className="menu">
        {options.map((option, index) => (
          <Ariakit.MenuItemRadio
            key={index}
            name={option.name}
            value={option.value}
            onChange={() => moveToTop(option)}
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
