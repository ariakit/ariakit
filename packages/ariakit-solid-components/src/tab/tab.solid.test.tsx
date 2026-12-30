import { useStoreState } from "@ariakit/solid-store";
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { useCompositeContext } from "../composite/composite-context.tsx";
import { createCompositeStore } from "../composite/composite-store.ts";
import { Role } from "../role/role.tsx";
import { useTabContext } from "./tab-context.tsx";
import { TabList } from "./tab-list.tsx";
import { TabPanel, useTabPanel } from "./tab-panel.tsx";
import { TabProvider } from "./tab-provider.tsx";
import { createTabStore, useTabStore } from "./tab-store.ts";
import type { TabStore } from "./tab-store.ts";
import { Tab } from "./tab.tsx";

function mount(content: () => JSX.Element) {
  const root = document.body.appendChild(document.createElement("div"));
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  return root;
}

test("controlled selection can be declined without echoing external updates", () => {
  const [id, setId] = createSignal("first");
  const [automatic, setAutomatic] = createSignal(false);
  const request = vi.fn();
  const tab = createRoot((dispose) => {
    onTestFinished(dispose);
    return useTabStore({
      get selectedId() {
        return id();
      },
      get selectOnMove() {
        return automatic();
      },
      setSelectedId: request,
    });
  });
  flush();
  expect(useTabStore).toBe(createTabStore);
  tab.setSelectedId("second");
  flush();
  expect(tab.getState().selectedId).toBe("first");
  setId("third");
  setAutomatic(true);
  flush();
  expect(tab.getState()).toMatchObject({
    selectedId: "third",
    selectOnMove: true,
  });
  expect(request.mock.calls).toEqual([["second"]]);
});

test("panels pair by order, honor label overrides, and only unmount their children", async () => {
  const [disabled, setDisabled] = createSignal(true);
  let tab!: TabStore;
  function Inspect() {
    tab = useTabContext()!;
    expect(useCompositeContext()).toBe(tab);
    return null;
  }
  const root = mount(() => (
    <TabProvider>
      <TabList>
        <Inspect />
        <Tab id="a" disabled={disabled()}>
          A
        </Tab>
        <Tab id="b">B</Tab>
        <Tab id="c" onClick={(event) => event.preventDefault()}>
          C
        </Tab>
      </TabList>
      <TabPanel id="one" unmountOnHide>
        One
      </TabPanel>
      <TabPanel id="two" aria-label="Second">
        Two
      </TabPanel>
      <TabPanel id="three">Three</TabPanel>
    </TabProvider>
  ));
  await expect.poll(() => tab.panel("a")?.id).toBe("one");
  expect(tab.getState().selectedId).toBe("b");
  expect(root.querySelector("#b")?.getAttribute("aria-controls")).toBe("two");
  expect(root.querySelector("#two")?.hasAttribute("aria-labelledby")).toBe(
    false,
  );
  expect(root.querySelector("#one")?.textContent).toBe("");
  root
    .querySelector("button#c")
    ?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  expect(tab.getState().selectedId).toBe("b");
  setDisabled(false);
  flush();
  await expect.poll(() => tab.item("a")?.dimmed).toBe(false);
  root.querySelector("button")!.click();
  await expect.poll(() => root.querySelector("#one")?.textContent).toBe("One");
});

test("a provider follows a replacement parent and releases the old registrations", async () => {
  const [swap, setSwap] = createSignal(false);
  let first!: TabStore;
  let second!: TabStore;
  const root = mount(() => {
    first = createTabStore({ defaultSelectedId: "first" });
    second = createTabStore({
      defaultSelectedId: "second",
      orientation: "vertical",
    });
    return (
      <TabProvider store={swap() ? second : first}>
        <TabList>
          <Tab id="first">First</Tab>
          <Tab id="second">Second</Tab>
        </TabList>
        <TabPanel id="one">One</TabPanel>
        <TabPanel id="two">Two</TabPanel>
      </TabProvider>
    );
  });
  await expect.poll(() => first.item("first")?.id).toBe("first");
  setSwap(true);
  flush();
  await expect.poll(() => second.item("second")?.id).toBe("second");
  expect(first.item("first")).toBeNull();
  expect(
    root.querySelector("[role=tablist]")?.getAttribute("aria-orientation"),
  ).toBe("vertical");
  await expect
    .poll(() => root.querySelector("#two")?.hasAttribute("hidden"))
    .toBe(false);
  first.setSelectedId("second");
  first.setSelectedId("first");
  flush();
  expect(root.querySelector("#second")?.getAttribute("aria-selected")).toBe(
    "true",
  );
});

test("an enclosing composite receives one tab and panel arrow keys change selection", async () => {
  let tab!: TabStore;
  const root = mount(() => {
    const composite = createCompositeStore({
      orientation: "vertical",
      virtualFocus: true,
    });
    tab = createTabStore({ composite, defaultSelectedId: "first" });
    return (
      <>
        <TabList store={tab}>
          <Tab id="first">First</Tab>
          <Tab id="second">Second</Tab>
        </TabList>
        <TabPanel store={tab} tabId="first">
          One
        </TabPanel>
        <TabPanel store={tab} tabId="second">
          Two
        </TabPanel>
      </>
    );
  });
  const items = () => tab.composite?.getState().items.map((item) => item.id);
  await expect.poll(items).toEqual(["first"]);
  expect(root.querySelector("button")?.tabIndex).toBe(-1);
  const event = new KeyboardEvent("keydown", {
    key: "ArrowRight",
    bubbles: true,
    cancelable: true,
  });
  root.querySelector("[role=tabpanel]")!.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  await expect.poll(items).toEqual(["second"]);
  expect(tab.getState().selectedId).toBe("second");
});

test("direct store getters rebind selectors, tabs and panels when the parent changes", async () => {
  const [swap, setSwap] = createSignal(false);
  let first!: TabStore;
  let second!: TabStore;
  let linked!: TabStore;
  const root = mount(() => {
    first = createTabStore({ defaultSelectedId: "a" });
    second = createTabStore({ defaultSelectedId: "b" });
    linked = createTabStore({
      get store() {
        return swap() ? second : first;
      },
    });
    const selectedId = useStoreState(linked, "selectedId");
    const panels = useStoreState(linked.panels, "items");
    return (
      <>
        <TabList store={linked}>
          <Tab id="a">A</Tab>
          <Tab id="b">B</Tab>
        </TabList>
        <TabPanel store={linked} id="p" tabId={selectedId()}>
          Content
        </TabPanel>
        <output>
          {selectedId()}:{panels()[0]?.tabId}
        </output>
      </>
    );
  });
  const status = () => root.querySelector("output")?.textContent;
  await expect.poll(status).toBe("a:a");
  setSwap(true);
  flush();
  await expect.poll(status).toBe("b:b");
  expect(first.item("a")).toBeNull();
  expect(second.item("b")?.element).toBe(root.querySelector("#b"));
  expect(linked.panel("b")?.id).toBe("p");
  linked.setSelectedId("a");
  await expect.poll(status).toBe("a:a");
  expect(second.getState().selectedId).toBe("a");
  first.setSelectedId("b");
  flush();
  expect(status()).toBe("a:a");
});

test("a panel hook releases a persistent scroll target when its Role unmounts", async () => {
  const [visible, setVisible] = createSignal(true);
  const scroller = document.createElement("div");
  const scroll = vi.spyOn(scroller, "scroll");
  const root = mount(() => {
    const store = createTabStore({ defaultSelectedId: "a" });
    const panel = useTabPanel({
      store,
      tabId: "a",
      scrollRestoration: true,
      scrollElement: { current: scroller },
    });
    return <>{visible() && <Role {...panel}>Panel</Role>}</>;
  });
  await expect.poll(() => scroll.mock.calls.length).toBe(1);
  Object.defineProperty(scroller, "scrollTop", { value: 40, writable: true });
  scroller.dispatchEvent(new Event("scroll"));
  setVisible(false);
  flush();
  expect(root.querySelector("[role=tabpanel]")).toBeNull();
  scroller.scrollTop = 80;
  scroller.dispatchEvent(new Event("scroll"));
  setVisible(true);
  flush();
  expect(scroll).toHaveBeenLastCalledWith(0, 40);
});
