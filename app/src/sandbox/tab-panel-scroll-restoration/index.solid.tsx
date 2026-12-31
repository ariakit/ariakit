import * as Ariakit from "@ariakit/solid";
import { useTabPanel } from "@ariakit/solid-components/tab/tab-panel";
import { button } from "@ariakit/ui/styles/button";
import { cx } from "clava";
import { createSignal, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

function Content() {
  return (
    <div class="w-[calc(100%+24px)] opacity-50">
      {Array.from({ length: 256 }, (_, i) => `${i} `)}
    </div>
  );
}

function Scroller(props: Ariakit.RoleProps) {
  return (
    <Ariakit.Role
      {...props}
      class={cx(
        props.class,
        "ak-popup-scroll ak-popup-cover !overflow-auto h-48 min-h-0 overscroll-contain",
      )}
    />
  );
}

type Target = "Default" | "Child" | "Parent";
type Mode = "" | "Unmount" | "Single";

function Tabs(target: Target, mode: Mode, reset: boolean) {
  const name = `${target}${mode}${reset ? "Reset" : ""}`;
  const parent = target === "Parent";
  const child = target === "Child";
  const single = mode === "Single";
  const store = Ariakit.createTabStore();
  const selectedId = Ariakit.useStoreState(store, "selectedId");
  const scrollElement: Ariakit.TabPanelProps["scrollElement"] = parent
    ? (panel) => panel.parentElement
    : child
      ? (panel) => panel.querySelector(".scroller")
      : undefined;

  const Panel = () => {
    return (
      <Ariakit.TabPanel
        tabId={single ? selectedId() : undefined}
        scrollRestoration={reset ? "reset" : true}
        scrollElement={scrollElement}
        unmountOnHide={mode === "Unmount"}
        render={target === "Default" ? Scroller : undefined}
        class="ak-tab-panel ak-popup-cover ak-popup-layer overflow-clip flex-none min-h-0"
      >
        {child ? (
          <Show when={single ? selectedId() : true} keyed>
            {(_id) => (
              <Scroller class="scroller">
                <Content />
              </Scroller>
            )}
          </Show>
        ) : (
          <Content />
        )}
      </Ariakit.TabPanel>
    );
  };

  return (
    <div
      class={cx(
        "ak-popup ak-tab-border flex flex-col overflow-clip z-10",
        parent && "!overflow-y-auto h-56",
      )}
    >
      <Ariakit.TabProvider store={store}>
        <Ariakit.TabList
          aria-label={name}
          class={cx(
            "ak-tab-list ak-popup-cover flex flex-none overflow-x-auto",
            parent && "sticky top-0 z-10",
          )}
        >
          <Ariakit.Tab class="ak-tab ak-tab-folder">{name} 1</Ariakit.Tab>
          <Ariakit.Tab class="ak-tab ak-tab-folder">{name} 2</Ariakit.Tab>
        </Ariakit.TabList>
        <Panel />
        {!single && <Panel />}
      </Ariakit.TabProvider>
    </div>
  );
}

function CollapsiblePanel() {
  const [visible, setVisible] = createSignal(true);
  const store = Ariakit.createTabStore({ defaultSelectedId: "article" });
  const panel = useTabPanel({
    store,
    tabId: "article",
    "aria-label": "Article",
    scrollRestoration: true,
    scrollElement: (panel) => panel.parentElement,
  });

  return (
    <div>
      <Ariakit.Button
        {...styles(button)}
        onClick={() => setVisible(!visible())}
      >
        {visible() ? "Hide article" : "Show article"}
      </Ariakit.Button>
      <section aria-label="Reader" class="h-48 overflow-auto">
        <Show when={visible()} fallback={<Content />}>
          <Ariakit.Role {...panel}>
            <Content />
          </Ariakit.Role>
        </Show>
      </section>
    </div>
  );
}

export default function Example() {
  const targets = ["Default", "Child", "Parent"] as const;
  const modes = ["", "Unmount", "Single"] as const;

  return (
    <div class="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2 w-[768px] max-w-full">
      {targets.map((target) =>
        modes.map((mode) => [
          Tabs(target, mode, false),
          Tabs(target, mode, true),
        ]),
      )}
      <CollapsiblePanel />
    </div>
  );
}
