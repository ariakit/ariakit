import * as Ariakit from "@ariakit/solid";
import { createMemoryRouter } from "react-router";
import { createSignal, onCleanup } from "solid-js";
import "./style.css";

const sections = [
  { path: "/", label: "Fruits", items: ["🍎 Apple", "🍇 Grape", "🍊 Orange"] },
  {
    path: "/vegetables",
    label: "Vegetables",
    items: ["🥕 Carrot", "🧅 Onion", "🥔 Potato"],
  },
  { path: "/meat", label: "Meat", items: ["🥩 Beef", "🍗 Chicken", "🥓 Pork"] },
];

export default function Example() {
  // Listen to navigation, including history changes, instead of keeping a
  // separate selection for the tabs.
  const router = createMemoryRouter(sections.map(({ path }) => ({ path })));
  const [path, setPath] = createSignal(router.state.location.pathname);
  const unsubscribe = router.subscribe(({ location }) =>
    setPath(location.pathname),
  );
  onCleanup(() => {
    unsubscribe();
    router.dispose();
  });
  const section = () => sections.find((item) => item.path === path());

  return (
    <div class="wrapper">
      <Ariakit.TabProvider selectedId={path()} selectOnMove={false}>
        <Ariakit.TabList aria-label="Groceries" class="tab-list">
          {sections.map(({ path, label }) => (
            <Ariakit.Tab<"a">
              id={path}
              class="tab"
              render={(props) => <a {...props} href={path} />}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                void router.navigate(path);
              }}
            >
              {label}
            </Ariakit.Tab>
          ))}
        </Ariakit.TabList>
        <div class="panels">
          <Ariakit.TabPanel tabId={path()} class="tab-panel">
            <ul>
              {section()?.items.map((item) => (
                <li>{item}</li>
              ))}
            </ul>
          </Ariakit.TabPanel>
        </div>
      </Ariakit.TabProvider>
    </div>
  );
}
