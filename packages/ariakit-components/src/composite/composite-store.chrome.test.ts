import { createStore, init, sync } from "@ariakit/store";
import { expect, onTestFinished, test, vi } from "vitest";
import { createComboboxStore } from "../combobox/combobox-store.ts";
import type { CompositeStoreItem } from "./composite-store.ts";
import { createCompositeStore, groupItemsByRows } from "./composite-store.ts";

function createComposite(items: CompositeStoreItem[]) {
  const store = createCompositeStore({ defaultItems: items });
  store.setState("renderedItems", items);
  return store;
}

test("moves through enabled items in one-dimensional composites", () => {
  const store = createComposite([
    { id: "one" },
    { id: "two", disabled: true },
    { id: "three" },
  ]);

  expect(store.next({ activeId: "one" })).toBe("three");
  expect(store.previous({ activeId: "three" })).toBe("one");
  expect(store.next({ activeId: "three" })).toBeUndefined();
  expect(store.previous({ activeId: "one" })).toBeUndefined();
});

// https://github.com/ariakit/ariakit/issues/9056
test("keeps the active ID when another item takes the element", async () => {
  const element = document.createElement("div");
  const store = createCompositeStore<CompositeStoreItem>({
    defaultItems: [{ id: "one" }, { id: "two" }],
    defaultActiveId: "one",
  });
  const stop = init(store);
  const unrenderItem = store.renderItem({ id: "one", element });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  unrenderItem();
  store.renderItem({ id: "two", element });
  await expect.poll(() => store.getState().renderedItems[0]?.id).toBe("two");
  expect(store.getState().activeId).toBe("one");
  stop();
});

// https://github.com/ariakit/ariakit/issues/9056
test("keeps the active ID when the active element unmounts", async () => {
  const store = createCompositeStore({ defaultActiveId: "one" });
  const stop = init(store);
  const unrenderItem = store.renderItem({
    id: "one",
    element: document.createElement("div"),
  });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  unrenderItem();
  store.renderItem({ id: "two", element: document.createElement("div") });
  await expect.poll(() => store.getState().renderedItems[0]?.id).toBe("two");
  expect(store.getState().activeId).toBe("one");
  stop();
});

// https://github.com/ariakit/ariakit/pull/9061
test.each([
  { ids: "two IDs", renderTime: 0 },
  { ids: "two IDs", renderTime: 100 },
  { ids: "new IDs", renderTime: 0 },
])(
  "stops following an item that renders $ids when it is active, with $renderTime ms for each render",
  async ({ ids, renderTime }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const element = document.createElement("div");
    const store = createCompositeStore({ defaultActiveId: "one" });
    const stop = init(store);
    let unrenderItem = store.renderItem({ id: "one", element });
    const renderItem = (id: string) => {
      unrenderItem();
      unrenderItem = store.renderItem({ id, element });
    };
    await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
    let renders = 0;
    const stopRendering = sync(store, ["activeId"], ({ activeId }) => {
      renders += 1;
      // The store has a lower limit. Without it, this would never end.
      if (renders > 200) return;
      vi.advanceTimersByTime(renderTime);
      if (ids === "new IDs") {
        renderItem(`new-${renders}`);
      } else {
        renderItem(activeId === "one" ? "active" : "one");
      }
    });
    // The store and the renders update each other in microtasks. No state tells
    // when they stop, but all of them run before the next frame.
    await new Promise(requestAnimationFrame);
    expect(renders).toBeLessThan(100);
    stopRendering();

    // The limit is temporary.
    const activeId = `${store.getState().activeId}`;
    renderItem(activeId);
    await expect
      .poll(() => store.getState().renderedItems[0]?.id)
      .toBe(activeId);
    vi.advanceTimersByTime(500);
    renderItem("two");
    await expect.poll(() => store.getState().activeId).toBe("two");
    stop();
  },
);

// https://github.com/ariakit/ariakit/pull/9061
test("follows an ID that keeps changing without a pause", async () => {
  const element = document.createElement("div");
  const store = createCompositeStore({ defaultActiveId: "page-0" });
  const stop = init(store);
  let unrenderItem = store.renderItem({ id: "page-0", element });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  for (let page = 1; page <= 20; page += 1) {
    unrenderItem();
    unrenderItem = store.renderItem({ id: `page-${page}`, element });
    await expect.poll(() => store.getState().activeId).toBe(`page-${page}`);
  }
  stop();
});

test("finds the last enabled item", () => {
  const store = createComposite([
    { id: "" },
    { id: "two" },
    { id: "three", disabled: true },
  ]);

  expect(store.last()).toBe("two");

  store.setState("renderedItems", [
    { id: "", disabled: true },
    { id: "two", disabled: true },
  ]);
  expect(store.last()).toBeUndefined();

  store.setState("renderedItems", [{ id: "" }]);
  expect(store.last()).toBe("");
});

test("groups item sets around the large-path threshold", () => {
  for (const fillerCount of [41, 42]) {
    const items: CompositeStoreItem[] = [
      { id: "undefined-1" },
      { id: "empty-1", rowId: "" },
      { id: "prototype-1", rowId: "__proto__" },
      { id: "undefined-2" },
      { id: "empty-2", rowId: "" },
      { id: "prototype-2", rowId: "__proto__" },
      ...Array.from({ length: fillerCount }, (_, index) => ({
        id: `filler-${index}`,
        rowId: "filler",
      })),
    ];
    const rows = groupItemsByRows(items);

    expect(rows).toEqual([
      [items[0], items[3]],
      [items[1], items[4]],
      [items[2], items[5]],
      items.slice(6),
    ]);
    expect(rows[0]?.[0]).toBe(items[0]);
    expect(rows[1]?.[0]).toBe(items[1]);
    expect(rows[2]?.[0]).toBe(items[2]);
  }
});

test("groups large interleaved rows", () => {
  const items: CompositeStoreItem[] = Array.from(
    { length: 48 },
    (_, index) => ({
      id: `item-${index}`,
      rowId: `row-${index % 2}`,
    }),
  );

  expect(groupItemsByRows(items)).toEqual([
    items.filter((_, index) => index % 2 === 0),
    items.filter((_, index) => index % 2 === 1),
  ]);
});

test("moves through rendered items with different object identities", () => {
  const registeredItems = [{ id: "one" }, { id: "two" }];
  const renderedItems = registeredItems.map((item) => ({ ...item }));
  const store = createCompositeStore({ defaultItems: registeredItems });
  store.setState("renderedItems", renderedItems);

  expect(store.next({ activeId: "one" })).toBe("two");
  expect(store.previous({ activeId: "two" })).toBe("one");

  store.setState("renderedItems", registeredItems);
  expect(store.next({ activeId: "one", renderedItems })).toBe("two");
  expect(store.previous({ activeId: "two", renderedItems })).toBe("one");
});

test("supports the deprecated skip number overload", () => {
  const store = createComposite([
    { id: "a1", rowId: "a" },
    { id: "a2", rowId: "a" },
    { id: "a3", rowId: "a" },
    { id: "b1", rowId: "b" },
    { id: "b2", rowId: "b" },
    { id: "b3", rowId: "b" },
    { id: "c1", rowId: "c" },
    { id: "c2", rowId: "c" },
    { id: "c3", rowId: "c" },
  ]);

  store.setActiveId("a1");
  expect(store.next(1)).toBe("a3");
  expect(store.down(1)).toBe("c1");

  store.setActiveId("a3");
  expect(store.previous(1)).toBe("a1");

  store.setActiveId("c1");
  expect(store.up(1)).toBe("a1");
});

test("loops through items and the composite element", () => {
  const store = createComposite([{ id: "one" }, { id: "two" }]);

  expect(store.next({ activeId: "two", focusLoop: true })).toBe("one");
  expect(store.previous({ activeId: "one", focusLoop: true })).toBe("two");
  expect(
    store.next({
      activeId: "two",
      focusLoop: true,
      compositeElementInFocusOrder: true,
    }),
  ).toBeNull();
  expect(store.next({ activeId: null })).toBe("one");
});

test("supports the deprecated focus order option", () => {
  const store = createComposite([{ id: "one" }, { id: "two" }]);

  expect(
    store.next({
      activeId: "two",
      focusLoop: true,
      includesBaseElement: true,
    }),
  ).toBeNull();
});

test("syncs deprecated composite element state", () => {
  const store = createCompositeStore();
  const stopStore = init(store);
  const compositeElement = document.createElement("div");
  const nextCompositeElement = document.createElement("div");

  store.setCompositeElement(compositeElement);
  expect(store.getState().compositeElement).toBe(compositeElement);
  expect(store.getState().baseElement).toBe(compositeElement);

  store.setState("baseElement", nextCompositeElement);
  expect(store.getState().compositeElement).toBe(nextCompositeElement);
  expect(store.getState().baseElement).toBe(nextCompositeElement);

  store.setBaseElement(null);
  expect(store.getState().compositeElement).toBeNull();
  expect(store.getState().baseElement).toBeNull();
  stopStore();
});

test("preserves a base element set before initialization", () => {
  const store = createCompositeStore();
  const compositeElement = document.createElement("div");

  store.setBaseElement(compositeElement);
  const stopStore = init(store);

  expect(store.getState().compositeElement).toBe(compositeElement);
  expect(store.getState().baseElement).toBe(compositeElement);
  stopStore();
});

test("syncs deprecated composite focus order state", () => {
  const store = createCompositeStore();
  const stopStore = init(store);

  store.setState("compositeElementInFocusOrder", true);
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  expect(store.getState().includesBaseElement).toBe(true);

  store.setState("includesBaseElement", false);
  expect(store.getState().compositeElementInFocusOrder).toBe(false);
  expect(store.getState().includesBaseElement).toBe(false);
  stopStore();
});

test("syncs deprecated aliases with connected stores", () => {
  const compositeElement = document.createElement("div");
  const nextCompositeElement = document.createElement("div");
  const legacySource = createStore({
    baseElement: compositeElement,
    includesBaseElement: true,
  });
  const legacyStore = createCompositeStore({ store: legacySource });
  const stopLegacyStore = init(legacyStore);

  expect(legacyStore.getState().compositeElement).toBe(compositeElement);
  expect(legacyStore.getState().compositeElementInFocusOrder).toBe(true);

  legacySource.setState("baseElement", nextCompositeElement);
  legacySource.setState("includesBaseElement", false);
  expect(legacyStore.getState().compositeElement).toBe(nextCompositeElement);
  expect(legacyStore.getState().compositeElementInFocusOrder).toBe(false);

  legacyStore.setCompositeElement(compositeElement);
  legacyStore.setState("compositeElementInFocusOrder", true);
  expect(legacySource.getState().baseElement).toBe(compositeElement);
  expect(legacySource.getState().includesBaseElement).toBe(true);
  stopLegacyStore();

  const source = createStore({
    compositeElement,
    compositeElementInFocusOrder: true,
  });
  const store = createCompositeStore({ store: source });
  const stopStore = init(store);

  expect(store.getState().baseElement).toBe(compositeElement);
  expect(store.getState().includesBaseElement).toBe(true);

  source.setState("compositeElement", nextCompositeElement);
  source.setState("compositeElementInFocusOrder", false);
  expect(store.getState().baseElement).toBe(nextCompositeElement);
  expect(store.getState().includesBaseElement).toBe(false);

  store.setBaseElement(compositeElement);
  store.setState("includesBaseElement", true);
  expect(source.getState().compositeElement).toBe(compositeElement);
  expect(source.getState().compositeElementInFocusOrder).toBe(true);
  stopStore();
});

test("syncs deprecated aliases on initialized derived stores", () => {
  const store = createComboboxStore();
  const stopStore = init(store);
  const compositeElement = document.createElement("div");
  const nextCompositeElement = document.createElement("div");

  store.setCompositeElement(compositeElement);
  expect(store.getState().compositeElement).toBe(compositeElement);
  expect(store.getState().baseElement).toBe(compositeElement);

  store.setState("baseElement", nextCompositeElement);
  expect(store.getState().compositeElement).toBe(nextCompositeElement);
  expect(store.getState().baseElement).toBe(nextCompositeElement);

  store.setState("compositeElementInFocusOrder", true);
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  expect(store.getState().includesBaseElement).toBe(true);

  store.setState("includesBaseElement", false);
  expect(store.getState().compositeElementInFocusOrder).toBe(false);
  expect(store.getState().includesBaseElement).toBe(false);
  stopStore();
});

test("prefers new composite focus order option", () => {
  const store = createCompositeStore({
    compositeElementInFocusOrder: false,
    includesBaseElement: true,
  });

  expect(store.getState().compositeElementInFocusOrder).toBe(false);
  expect(store.getState().includesBaseElement).toBe(false);
});

test("inverts horizontal navigation in RTL", () => {
  const store = createComposite([{ id: "one" }, { id: "two" }]);

  expect(store.next({ activeId: "two", rtl: true })).toBe("one");
  expect(store.previous({ activeId: "one", rtl: true })).toBe("two");
});

test("wraps across grid rows", () => {
  const store = createComposite([
    { id: "a1", rowId: "a" },
    { id: "a2", rowId: "a" },
    { id: "b1", rowId: "b" },
    { id: "b2", rowId: "b" },
  ]);

  expect(store.next({ activeId: "a2" })).toBeUndefined();
  expect(store.next({ activeId: "a2", focusWrap: true })).toBe("b1");
  expect(store.previous({ activeId: "b1", focusWrap: true })).toBe("a2");
  expect(store.next({ activeId: "b2", focusLoop: true, focusWrap: true })).toBe(
    "a1",
  );
});

test("moves vertically in grids and shifts across uneven rows", () => {
  const store = createComposite([
    { id: "a1", rowId: "a" },
    { id: "a2", rowId: "a" },
    { id: "a3", rowId: "a" },
    { id: "b1", rowId: "b" },
  ]);

  expect(store.down({ activeId: "a1" })).toBe("b1");
  expect(store.up({ activeId: "b1" })).toBe("a1");
  expect(store.down({ activeId: "a3" })).toBeUndefined();
  expect(store.down({ activeId: "a3", focusShift: true })).toBe("b1");
});

test("scans within the active item's row on grids", () => {
  const store = createComposite([
    { id: "a1", rowId: "a" },
    { id: "a2", rowId: "a", disabled: true },
    { id: "a3", rowId: "a" },
    { id: "b1", rowId: "b" },
  ]);

  // Skip the disabled item in the same row.
  expect(store.next({ activeId: "a1" })).toBe("a3");
  // Stop at the row boundary.
  expect(store.next({ activeId: "a3" })).toBeUndefined();
  // Move backward within the row.
  expect(store.previous({ activeId: "a3" })).toBe("a1");
  // Do not enter the previous row.
  expect(store.previous({ activeId: "b1" })).toBeUndefined();
});

test("loops within the active item's row on grids", () => {
  const store = createComposite([
    { id: "a1", rowId: "a" },
    { id: "a2", rowId: "a" },
    { id: "a3", rowId: "a", disabled: true },
    { id: "b1", rowId: "b" },
    { id: "b2", rowId: "b" },
  ]);

  expect(store.next({ activeId: "a2", focusLoop: true })).toBe("a1");
  expect(store.previous({ activeId: "b1", focusLoop: true })).toBe("b2");
  // Skip the disabled item when looping backward.
  expect(store.previous({ activeId: "a1", focusLoop: true })).toBe("a2");
});

test("loops past disabled items in one-dimensional composites", () => {
  const store = createComposite([
    { id: "one" },
    { id: "two" },
    { id: "three", disabled: true },
  ]);

  expect(store.next({ activeId: "two", focusLoop: true })).toBe("one");
  expect(store.previous({ activeId: "one", focusLoop: true })).toBe("two");
});

test("moves vertically in one-dimensional composites", () => {
  const store = createComposite([
    { id: "one" },
    { id: "two", disabled: true },
    { id: "three" },
  ]);

  expect(store.down({ activeId: "one" })).toBe("three");
  expect(store.down({ activeId: "three", focusLoop: true })).toBe("one");
  expect(store.up({ activeId: "one", focusLoop: true })).toBe("three");
});

test("handles falsy item ids and row ids", () => {
  // An item with an empty string id must not return itself when looping.
  const single = createComposite([{ id: "" }]);
  expect(single.next({ activeId: "", focusLoop: true })).toBeUndefined();

  const items = createComposite([{ id: "" }, { id: "next" }]);
  expect(items.next({ activeId: "" })).toBe("next");
  expect(items.previous({ activeId: "next" })).toBe("");

  // Empty string row ids behave like undefined row ids when moving vertically.
  const store = createComposite([{ id: "b", rowId: "" }, { id: "a" }]);
  expect(store.down({ activeId: "b" })).toBe("a");
  expect(store.up({ activeId: "a" })).toBe("b");
});
