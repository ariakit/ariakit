import { createStore, init, omit, pick, subscribe, sync } from "@ariakit/store";
import { afterEach, expect, test, vi } from "vitest";
import { createCompositeStore } from "../composite/composite-store.ts";
import { createCollectionStore } from "./collection-store.ts";

afterEach(() => {
  document.body.replaceChildren();
});

function deriveItemsStore(
  store: ReturnType<typeof createCollectionStore>,
  kind: "collection" | "picked" | "omitted",
) {
  if (kind === "picked") {
    return pick(store, ["items"]);
  }
  if (kind === "omitted") {
    return omit(store, ["renderedItems"]);
  }
  return store;
}

test("registers, updates, and unregisters collection items", async () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const stop = init(store);

  try {
    const unregister = store.registerItem({ id: "item", value: "one" });

    await expect
      .poll(() => store.getState().items)
      .toEqual([{ id: "item", value: "one" }]);
    expect(store.item("item")).toEqual({ id: "item", value: "one" });

    const restore = store.registerItem({ id: "item", value: "two" });

    await expect
      .poll(() => store.getState().items)
      .toEqual([{ id: "item", value: "two" }]);
    expect(store.item("item")).toEqual({ id: "item", value: "two" });

    restore();

    await expect
      .poll(() => store.getState().items)
      .toEqual([{ id: "item", value: "one" }]);

    unregister();

    expect(store.getState().items).toEqual([{ id: "item", value: "one" }]);
    expect(store.item("item")).toBeNull();

    await expect.poll(() => store.getState().items).toEqual([]);
  } finally {
    stop();
  }
});

test("restores layered registrations in a large collection", async () => {
  const items = Array.from({ length: 65 }, (_, index) => ({
    id: `item-${index + 1}`,
    value: "original",
  }));
  const store = createCollectionStore({ defaultItems: items });
  const stop = init(store);
  const initialItems = store.getState().items;

  try {
    const restoreOne = store.registerItem({
      id: "item-33",
      value: "one",
    });
    const restoreTwo = store.registerItem({
      id: "item-33",
      value: "two",
    });

    await expect.poll(() => store.getState().items[32]?.value).toBe("two");
    expect(initialItems[32]?.value).toBe("original");
    const itemsWithTwo = store.getState().items;

    restoreTwo();

    await expect.poll(() => store.getState().items[32]?.value).toBe("one");
    expect(itemsWithTwo[32]?.value).toBe("two");

    restoreOne();

    await expect.poll(() => store.getState().items[32]?.value).toBe("original");
  } finally {
    stop();
  }
});

test("merges the same item registered through composed stores in a large collection", async () => {
  const parent = createCollectionStore<{ id: string; value?: string }>();
  const child = createCollectionStore({ store: parent });
  const stop = init(child);

  try {
    // Every registration below happens before the first one is published, so
    // both stores change the same list.
    for (let i = 0; i < 65; i += 1) {
      child.registerItem({ id: `item-${i}` });
    }
    const unregisterParentItem = parent.registerItem({ id: "parent-item" });
    child.registerItem({ id: "shared-item", value: "child" });
    parent.registerItem({ id: "shared-item", value: "parent" });
    unregisterParentItem();
    child.registerItem({ id: "parent-item", value: "child" });

    await expect.poll(() => child.getState().items).toHaveLength(67);
    expect(child.getState().items.slice(65)).toEqual([
      { id: "shared-item", value: "parent" },
      { id: "parent-item", value: "child" },
    ]);
    expect(parent.getState().items).toEqual(child.getState().items);
  } finally {
    stop();
  }
});

test("publishes items registered after others that registered while the store started", async () => {
  const parent = createCollectionStore();
  const child = createCollectionStore({ store: parent });
  parent.registerItem({ id: "first" });
  const unsubscribe = subscribe(parent, ["items"], () => {
    unsubscribe();
    child.registerItem({ id: "second" });
  });
  const stop = init(parent);

  try {
    child.registerItem({ id: "third" });

    await expect
      .poll(() => parent.getState().items.map((item) => item.id))
      .toContain("third");
  } finally {
    stop();
  }
});

test("keeps published items unchanged when items register and unregister", async () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const stop = init(store);

  try {
    const unregisterFirst = store.renderItem({ id: "first" });
    store.renderItem({ id: "second" });

    await expect.poll(() => store.getState().renderedItems).toHaveLength(2);
    const { items, renderedItems } = store.getState();

    unregisterFirst();
    store.renderItem({ id: "second", value: "updated" });
    store.renderItem({ id: "third" });

    await expect
      .poll(() => store.getState().renderedItems)
      .toEqual([{ id: "second", value: "updated" }, { id: "third" }]);
    expect(store.getState().items).toEqual(store.getState().renderedItems);
    expect(items).toEqual([{ id: "first" }, { id: "second" }]);
    expect(renderedItems).toEqual([{ id: "first" }, { id: "second" }]);
  } finally {
    stop();
  }
});

test("rebuilds a large cache after crossing its threshold", async () => {
  const store = createCollectionStore<{
    id: string;
    value?: string;
  }>();
  const stop = init(store);
  const cleanups = Array.from({ length: 64 }, (_, index) =>
    store.registerItem({ id: `item-${index + 1}` }),
  );

  try {
    await expect.poll(() => store.getState().items).toHaveLength(64);

    cleanups.pop()?.();
    await expect.poll(() => store.getState().items).toHaveLength(63);

    const remove = store.registerItem({
      id: "item-64",
      value: "restored",
    });
    const restore = store.registerItem({
      id: "item-64",
      value: "layered",
    });

    await expect
      .poll(() => store.getState().items.at(-1)?.value)
      .toBe("layered");
    expect(
      store.getState().items.filter((item) => item.id === "item-64"),
    ).toHaveLength(1);

    restore();
    await expect
      .poll(() => store.getState().items.at(-1)?.value)
      .toBe("restored");

    remove();
    await expect.poll(() => store.getState().items).toHaveLength(63);

    for (const cleanup of cleanups) {
      cleanup();
    }
    await expect.poll(() => store.getState().items).toEqual([]);
  } finally {
    stop();
  }
});

test("invalidates a large cache when a synchronized store changes", async () => {
  const items = Array.from({ length: 65 }, (_, index) => ({
    id: `item-${index + 1}`,
    value: "original",
  }));
  const parent = createCollectionStore({ defaultItems: items });
  const store = createCollectionStore({ store: parent });
  const stopParent = init(parent);
  const stop = init(store);

  try {
    const unregister = store.registerItem({
      id: "child-item",
      value: "child",
    });
    await expect.poll(() => store.getState().items).toHaveLength(66);

    const restoreParent = parent.registerItem({
      id: "parent-item",
      value: "parent",
    });
    await expect
      .poll(
        () =>
          store.getState().items.find((item) => item.id === "parent-item")
            ?.value,
      )
      .toBe("parent");

    const restoreChild = store.registerItem({
      id: "parent-item",
      value: "child",
    });
    await expect
      .poll(
        () =>
          store.getState().items.find((item) => item.id === "parent-item")
            ?.value,
      )
      .toBe("child");
    expect(
      store.getState().items.filter((item) => item.id === "parent-item"),
    ).toHaveLength(1);

    restoreChild();
    await expect
      .poll(
        () =>
          store.getState().items.find((item) => item.id === "parent-item")
            ?.value,
      )
      .toBe("parent");

    restoreParent();
    await expect
      .poll(() =>
        store.getState().items.some((item) => item.id === "parent-item"),
      )
      .toBe(false);

    unregister();
    await expect.poll(() => store.getState().items).toHaveLength(65);
  } finally {
    stop();
    stopParent();
  }
});

test("resolves controlled items added after initialization", () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const stop = init(store);

  try {
    const apple = { id: "apple", value: "Apple" };
    store.setState("items", [apple]);

    expect(store.item("apple")).toBe(apple);

    store.setState("items", []);

    expect(store.item("apple")).toBeNull();
  } finally {
    stop();
  }
});

test("synchronizes controlled item lookups while stopped", () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const stop = init(store);
  const apple = { id: "apple", value: "Apple" };

  store.setState("items", [apple]);
  expect(store.item("apple")).toBe(apple);

  stop();
  store.setState("items", []);

  const stopAgain = init(store);
  try {
    expect(store.getState().items).toEqual([]);
    expect(store.item("apple")).toBeNull();
  } finally {
    stopAgain();
  }
});

test("updates controlled item lookups before external sync listeners", () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const observedItems: Array<{ id: string; value?: string } | null> = [];
  const stopSync = sync(store, ["items"], (state) => {
    const id = state.items[0]?.id;
    if (!id) return;
    observedItems.push(store.item(id));
  });
  const stop = init(store);

  try {
    const apple = { id: "apple", value: "Apple" };
    store.setState("items", [apple]);

    expect(observedItems).toEqual([apple]);
  } finally {
    stop();
    stopSync();
  }
});

test("restores a controlled twin after its item unregisters", async () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const stop = init(store);

  try {
    const unregister = store.registerItem({ id: "apple", value: "mounted" });
    await expect.poll(() => store.getState().items).toHaveLength(1);

    const controlledApple = { id: "apple", value: "controlled" };
    store.setState("items", [controlledApple]);

    expect(store.item("apple")?.value).toBe("mounted");

    unregister();

    expect(store.item("apple")).toBe(controlledApple);
  } finally {
    stop();
  }
});

test("preserves controlled items across registration flushes", async () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const stop = init(store);

  try {
    const apple = { id: "apple", value: "Apple" };
    store.setState("items", [apple]);

    const unregister = store.registerItem({ id: "banana", value: "Banana" });
    await expect.poll(() => store.getState().items[0]?.id).toBe("banana");

    expect(store.item("apple")).toBe(apple);

    unregister();
    await expect.poll(() => store.getState().items).toEqual([]);

    expect(store.item("apple")).toBe(apple);
  } finally {
    stop();
  }
});

test("treats reused registration snapshots as controlled updates", async () => {
  const store = createCollectionStore<{ id: string; value?: string }>();
  const stop = init(store);

  try {
    const unregister = store.registerItem({
      id: "banana",
      value: "Banana",
    });
    await expect.poll(() => store.getState().items).toHaveLength(1);
    const registeredItems = store.getState().items;

    const orange = { id: "orange", value: "Orange" };
    store.setState("items", [orange]);
    store.setState("items", registeredItems);

    expect(store.item("orange")).toBeNull();

    unregister();

    expect(store.item("banana")).toBe(registeredItems[0]);
  } finally {
    stop();
  }
});

test("treats registration snapshots reused by stale stores as controlled", async () => {
  const apple = { id: "apple", value: "Apple" };
  const parent = createCollectionStore({ defaultItems: [apple] });
  const staleStore = createCollectionStore({ store: parent });
  const stop = init(parent);

  try {
    const banana = { id: "banana", value: "Banana" };
    const unregister = parent.registerItem(banana);
    await expect.poll(() => parent.getState().items).toContain(banana);
    const registeredItems = parent.getState().items;

    staleStore.setState("items", registeredItems);
    unregister();

    expect(staleStore.getState().items).toContain(banana);
    expect(staleStore.item("banana")).toBe(banana);
  } finally {
    stop();
  }
});

test("treats registration snapshots reused reentrantly as controlled", async () => {
  const parent = createCollectionStore<{ id: string }>();
  const staleStore = createCollectionStore({ store: parent });
  const stop = init(parent);
  const banana = { id: "banana" };
  const stopSync = sync(parent, ["items"], ({ items }) => {
    if (!items.includes(banana)) return;
    staleStore.setState("items", items);
  });

  try {
    const unregister = parent.registerItem(banana);
    await expect.poll(() => staleStore.getState().items).toContain(banana);

    unregister();

    expect(staleStore.getState().items).toContain(banana);
    expect(staleStore.item("banana")).toBe(banana);
  } finally {
    stopSync();
    stop();
  }
});

test("treats snapshots reasserted on their originating store as controlled", async () => {
  const store = createCollectionStore<{ id: string }>();
  const stop = init(store);
  const banana = { id: "banana" };
  const orange = { id: "orange" };
  let rewroteItems = false;
  const stopSync = sync(store, ["items"], ({ items }) => {
    if (rewroteItems || !items.includes(banana)) return;
    rewroteItems = true;
    store.setState("items", [orange]);
    store.setState("items", items);
  });

  try {
    const unregister = store.registerItem(banana);
    await expect.poll(() => rewroteItems).toBe(true);

    unregister();
    await expect.poll(() => store.getState().items).toEqual([]);

    expect(store.item("banana")).toBe(banana);
  } finally {
    stopSync();
    stop();
  }
});

test("treats snapshots reasserted through parent stores as controlled", async () => {
  const parent = createStore({
    items: [] as Array<{ id: string }>,
    renderedItems: [] as Array<{ id: string }>,
  });
  const store = createCollectionStore({ store: parent });
  const banana = { id: "banana" };
  const orange = { id: "orange" };
  let rewroteItems = false;
  const stopSync = sync(parent, ["items"], ({ items }) => {
    if (rewroteItems || !items.includes(banana)) return;
    rewroteItems = true;
    store.setState("items", [orange]);
    parent.setState("items", items);
  });
  const stop = init(store);

  try {
    const unregister = store.registerItem(banana);
    await expect.poll(() => rewroteItems).toBe(true);

    unregister();
    await expect.poll(() => store.getState().items).toEqual([]);

    expect(store.item("banana")).toBe(banana);
  } finally {
    stop();
    stopSync();
  }
});

test("treats snapshots reasserted before composed store sync as controlled", async () => {
  const parent = createCollectionStore<{ id: string }>();
  const store = createCollectionStore({ store: parent });
  const stopParent = init(parent);
  const banana = { id: "banana" };
  let wroteWhileStale = false;
  const stopSync = sync(parent, ["items"], ({ items }) => {
    if (!items.includes(banana)) return;
    wroteWhileStale = !store.getState().items.includes(banana);
    store.setState("items", items);
  });
  const stopStore = init(store);

  try {
    const unregister = store.registerItem(banana);
    await expect.poll(() => store.getState().items).toContain(banana);

    expect(wroteWhileStale).toBe(true);

    unregister();
    await expect.poll(() => store.getState().items).toEqual([]);

    expect(store.item("banana")).toBe(banana);
  } finally {
    stopStore();
    stopSync();
    stopParent();
  }
});

test("does not control registration snapshots during ancestor initialization", async () => {
  const parent = createCollectionStore<{ id: string }>();
  const store = createCollectionStore({ store: parent });
  const banana = { id: "banana" };
  const unregister = parent.registerItem(banana);
  const stop = init(store);

  try {
    await expect.poll(() => parent.getState().items).toContain(banana);

    unregister();
    await expect.poll(() => parent.getState().items).toEqual([]);
    await expect.poll(() => store.getState().items).toEqual([]);

    expect(parent.item("banana")).toBeNull();
    expect(store.item("banana")).toBeNull();
  } finally {
    stop();
  }
});

test("does not control registration snapshots across composed ancestors", async () => {
  const root = createCollectionStore<{ id: string }>();
  const middle = createCollectionStore({ store: root });
  const leaf = createCollectionStore({ store: middle });
  const stop = init(leaf);

  try {
    const unregister = leaf.registerItem({ id: "banana" });
    await expect.poll(() => root.getState().items).toHaveLength(1);

    unregister();
    await expect.poll(() => leaf.getState().items).toEqual([]);

    expect(root.item("banana")).toBeNull();
    expect(middle.item("banana")).toBeNull();
    expect(leaf.item("banana")).toBeNull();
  } finally {
    stop();
  }
});

test("preserves controlled items across staggered composed initialization", async () => {
  const root = createCollectionStore<{ id: string; value: string }>();
  const middle = createCollectionStore({ store: root });
  const leaf = createCollectionStore({ store: middle });

  const stopRoot = init(root);
  const stopLeaf = init(leaf);
  root.setState("items", [{ id: "item", value: "one" }]);
  stopLeaf();

  const stopMiddle = init(middle);
  root.setState("items", [{ id: "item", value: "two" }]);
  stopMiddle();

  const controlledItem = { id: "item", value: "three" };
  root.setState("items", [controlledItem]);
  const registeredItem = { id: "registered", value: "live" };
  const unregister = root.registerItem(registeredItem);
  await expect.poll(() => root.getState().items).toEqual([registeredItem]);

  expect(root.item("item")).toBe(controlledItem);
  expect(middle.item("item")).toBe(controlledItem);
  expect(leaf.item("item")).toBe(controlledItem);

  const stop = init(leaf);

  try {
    expect(root.item("item")).toBe(controlledItem);
    expect(middle.item("item")).toBe(controlledItem);
    expect(leaf.item("item")).toBe(controlledItem);

    unregister();

    expect(root.item("registered")).toBeNull();
    expect(middle.item("registered")).toBeNull();
    expect(leaf.item("registered")).toBeNull();

    await expect.poll(() => root.getState().items).toEqual([]);

    expect(root.item("item")).toBe(controlledItem);
    expect(middle.item("item")).toBe(controlledItem);
    expect(leaf.item("item")).toBe(controlledItem);
  } finally {
    stop();
    stopRoot();
  }
});

test("preserves controlled items across composed parent registration flushes", async () => {
  const parent = createCollectionStore<{ id: string; value: string }>();
  const store = createCollectionStore({ store: parent });
  const stop = init(store);

  try {
    const orange = { id: "orange", value: "Orange" };
    parent.setState("items", [orange]);

    const banana = { id: "banana", value: "Banana" };
    const unregister = parent.registerItem(banana);
    await expect.poll(() => parent.getState().items).toContain(banana);

    expect(parent.item("orange")).toBe(orange);
    expect(store.item("orange")).toBe(orange);

    unregister();

    expect(parent.item("banana")).toBeNull();
    expect(store.item("banana")).toBeNull();

    await expect.poll(() => parent.getState().items).toEqual([]);

    expect(parent.item("orange")).toBe(orange);
    expect(store.item("orange")).toBe(orange);
  } finally {
    stop();
  }
});

test("synchronizes items through composite parent stores", () => {
  const parent = createCompositeStore<{ id: string }>();
  const store = createCollectionStore({ store: parent });
  const stop = init(store);

  try {
    const apple = { id: "apple" };
    store.setState("items", [apple]);

    expect(parent.getState().items).toEqual([apple]);
    expect(store.getState().items).toEqual([apple]);
    expect(parent.item("apple")).toBe(apple);
    expect(store.item("apple")).toBe(apple);
  } finally {
    stop();
  }
});

test.each([
  ["collection", "apple"],
  ["picked", undefined],
  ["omitted", undefined],
] as const)(
  "preserves parent listener lookup timing through %s stores",
  (kind, expectedItemId) => {
    const parent = createStore({
      items: [] as Array<{ id: string }>,
      renderedItems: [] as Array<{ id: string }>,
    });
    let store!: ReturnType<typeof createCollectionStore>;
    let observedIds: [string | undefined, string | undefined] | undefined;
    const stopSync = sync(parent, ["items"], ({ items }) => {
      const id = items[0]?.id;
      if (!id) return;
      observedIds = [store.getState().items[0]?.id, store.item(id)?.id];
    });
    store = createCollectionStore({ store: parent });
    const derivedStore = deriveItemsStore(store, kind);

    derivedStore.setState("items", (items) => [...items, { id: "apple" }]);

    expect(observedIds).toEqual(["apple", expectedItemId]);
    stopSync();
  },
);

test("synchronizes controlled item lookups across composed stores", async () => {
  const parent = createCollectionStore<{ id: string; value?: string }>();
  const store = createCollectionStore({ store: parent });
  const stopParent = init(parent);
  const stop = init(store);

  try {
    const apple = { id: "apple", value: "Apple" };
    store.setState("items", [apple]);

    expect(parent.item("apple")).toBe(apple);
    expect(store.item("apple")).toBe(apple);

    const orange = { id: "orange", value: "Orange" };
    parent.setState("items", [orange]);

    expect(parent.item("apple")).toBeNull();
    expect(store.item("apple")).toBeNull();
    expect(parent.item("orange")).toBe(orange);
    expect(store.item("orange")).toBe(orange);

    const unregister = store.registerItem({ id: "banana", value: "Banana" });
    await expect.poll(() => parent.item("banana")?.value).toBe("Banana");

    const nestedStore = createCollectionStore({ store });
    const stopNested = init(nestedStore);

    try {
      expect(nestedStore.item("banana")?.value).toBe("Banana");

      unregister();

      expect(parent.item("banana")).toBeNull();
      expect(store.item("banana")).toBeNull();
      expect(nestedStore.item("banana")).toBeNull();
    } finally {
      stopNested();
    }
  } finally {
    stop();
    stopParent();
  }
});

test("indexes child-controlled items once across composed stores", () => {
  const parent = createCollectionStore();
  const store = createCollectionStore({ store: parent });
  const stores = Array.from({ length: 9 }, () =>
    createCollectionStore({ store: parent }),
  );
  const stops = [init(parent), init(store), ...stores.map(init)];
  let idReads = 0;
  const items = Array.from({ length: 100 }, (_, index) => ({
    get id() {
      idReads += 1;
      return `item-${index + 1}`;
    },
  }));

  try {
    store.setState("items", items);

    expect(idReads).toBe(items.length);
  } finally {
    for (const stop of stops) {
      stop();
    }
  }
});

test("preserves controlled lookups when composing from a stale store", () => {
  const apple = { id: "apple", value: "Apple" };
  const parent = createCollectionStore({ defaultItems: [apple] });
  const staleStore = createCollectionStore({ store: parent });
  const stopParent = init(parent);

  try {
    const orange = { id: "orange", value: "Orange" };
    parent.setState("items", [orange]);

    const store = createCollectionStore({ store: staleStore });

    expect(parent.item("apple")).toBeNull();
    expect(store.item("apple")).toBeNull();
    expect(parent.item("orange")).toBe(orange);
    expect(store.item("orange")).toBe(orange);
  } finally {
    stopParent();
  }
});

test("restores composed registrations before child initialization", () => {
  const parent = createCollectionStore<{ id: string; value?: string }>();
  const store = createCollectionStore({ store: parent });
  const unregisterParent = parent.registerItem({
    id: "item",
    value: "parent",
  });
  const unregisterChild = store.registerItem({
    id: "item",
    value: "child",
  });

  expect(parent.item("item")?.value).toBe("child");
  expect(store.item("item")?.value).toBe("child");

  unregisterChild();

  expect(parent.item("item")?.value).toBe("parent");
  expect(store.item("item")?.value).toBe("parent");

  unregisterParent();

  expect(parent.item("item")).toBeNull();
  expect(store.item("item")).toBeNull();
});

test("preserves controlled items when a composed store initializes late", async () => {
  const apple = { id: "apple", value: "Apple" };
  const parent = createCollectionStore({ defaultItems: [apple] });
  const store = createCollectionStore({ store: parent });
  const stopParent = init(parent);

  try {
    const orange = { id: "orange", value: "Orange" };
    parent.setState("items", [orange]);

    const unregister = parent.registerItem({
      id: "banana",
      value: "Banana",
    });
    await expect.poll(() => parent.getState().items).toHaveLength(2);

    const stop = init(store);

    try {
      unregister();

      expect(parent.item("banana")).toBeNull();
      expect(store.item("banana")).toBeNull();
      expect(parent.item("orange")).toBe(orange);
      expect(store.item("orange")).toBe(orange);
      expect(parent.item("apple")).toBeNull();
      expect(store.item("apple")).toBeNull();

      await expect.poll(() => store.getState().items).toEqual([apple]);
    } finally {
      stop();
    }
  } finally {
    stopParent();
  }
});

// https://github.com/ariakit/ariakit/issues/9025
test("removes items that unregister after a composed store stops", async () => {
  const parent = createCollectionStore();
  const child = createCollectionStore({ store: parent });
  const stopParent = init(parent);
  const stopChild = init(child);

  try {
    const unregisterFirst = parent.renderItem({ id: "first" });
    const unregisterSecond = child.renderItem({ id: "second" });
    parent.renderItem({ id: "third" });

    await expect.poll(() => parent.getState().renderedItems).toHaveLength(3);

    // React stops the store of a provider before it unregisters the items.
    stopChild();
    unregisterFirst();
    unregisterSecond();

    await expect
      .poll(() => parent.getState().renderedItems)
      .toEqual([{ id: "third" }]);
    expect(parent.getState().items).toEqual([{ id: "third" }]);
  } finally {
    stopChild();
    stopParent();
  }
});

// https://github.com/ariakit/ariakit/issues/9025
test("keeps items that register again with the same id after a composed store stops", async () => {
  const parent = createCollectionStore();
  const child = createCollectionStore({ store: parent });
  const stopParent = init(parent);
  const stopChild = init(child);
  const previousElement = document.createElement("button");
  const nextElement = document.createElement("button");
  const childElement = document.createElement("button");
  document.body.append(previousElement, childElement);

  try {
    const unregister = parent.renderItem({
      id: "item",
      element: previousElement,
    });
    const unregisterChildItem = child.renderItem({
      id: "child-item",
      element: childElement,
    });

    await expect.poll(() => parent.getState().renderedItems).toHaveLength(2);

    stopChild();
    previousElement.replaceWith(nextElement);
    childElement.remove();
    unregister();
    parent.renderItem({ id: "item", element: nextElement });
    unregisterChildItem();

    await expect.poll(() => parent.getState().renderedItems).toHaveLength(1);
    expect(parent.getState().renderedItems[0]?.element).toBe(nextElement);
    expect(parent.getState().items).toHaveLength(1);
    expect(parent.getState().items[0]?.element).toBe(nextElement);
  } finally {
    stopChild();
    stopParent();
  }
});

// https://github.com/ariakit/ariakit/issues/9025
test("orders items by DOM position after nested composed stores start again", async () => {
  const root = createCollectionStore();
  const middle = createCollectionStore({ store: root });
  const leaf = createCollectionStore({ store: middle });
  // React runs the effects of the innermost component first.
  const startStores = () => [leaf, middle, root].map((store) => init(store));
  const first = document.createElement("button");
  const second = document.createElement("button");
  const third = document.createElement("button");
  const fourth = document.createElement("button");
  document.body.append(first, second, third, fourth);
  let stops = startStores();

  try {
    leaf.renderItem({ id: "third", element: third });
    middle.renderItem({ id: "first", element: first });
    // Strict Mode stops the stores before they publish the first items.
    for (const stop of stops) {
      stop();
    }
    root.renderItem({ id: "fourth", element: fourth });
    leaf.renderItem({ id: "second", element: second });
    stops = startStores();

    await expect
      .poll(() => root.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second", "third", "fourth"]);
    expect(root.getState().items).toHaveLength(4);
    expect(middle.getState().renderedItems).toEqual(
      root.getState().renderedItems,
    );
    expect(leaf.getState().renderedItems).toEqual(
      root.getState().renderedItems,
    );
  } finally {
    for (const stop of stops) {
      stop();
    }
  }
});

test("orders rendered items by DOM position", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const first = document.createElement("button");
  const second = document.createElement("button");
  document.body.append(first, second);

  try {
    const unrenderSecond = store.renderItem({
      id: "second",
      element: second,
    });
    const unrenderFirst = store.renderItem({ id: "first", element: first });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second"]);

    unrenderFirst();
    unrenderSecond();

    await expect.poll(() => store.getState().renderedItems).toEqual([]);
  } finally {
    stop();
  }
});

// https://github.com/ariakit/ariakit/issues/7896
test("reorders rendered items when their elements move", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const list = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  const third = document.createElement("button");
  list.append(first, second, third);
  document.body.append(list);

  try {
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });
    store.renderItem({ id: "third", element: third });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second", "third"]);

    // Moving the elements doesn't register the items again.
    list.insertBefore(third, second);

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "third", "second"]);
  } finally {
    stop();
  }
});

test("reorders rendered items when an element moves again outside of their parent", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const pinned = document.createElement("div");
  const list = document.createElement("div");
  const done = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  list.append(first, second);
  document.body.append(pinned, list, done);

  try {
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second"]);

    // This move keeps the order. Let the store observe it before the next one.
    done.append(second);
    await new Promise((resolve) => setTimeout(resolve));
    pinned.append(second);

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["second", "first"]);
  } finally {
    stop();
  }
});

test("reorders rendered items when elements move again before the store updates", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const list = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  const third = document.createElement("button");
  list.append(first, second, third);
  document.body.append(list);

  try {
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });
    store.renderItem({ id: "third", element: third });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second", "third"]);

    // An app can undo an optimistic reorder in the next microtask.
    list.prepend(third);
    queueMicrotask(() => list.append(third));

    // Wait for the observers. The order is already the expected one before.
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.getState().renderedItems.map((item) => item.id)).toEqual([
      "first",
      "second",
      "third",
    ]);
  } finally {
    stop();
  }
});

test("reorders rendered items in a shadow root when an element leaves and returns", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const host = document.createElement("div");
  const list = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  const third = document.createElement("button");
  host.attachShadow({ mode: "open" }).append(list);
  list.append(first, second, third);
  document.body.append(host);

  try {
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });
    store.renderItem({ id: "third", element: third });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second", "third"]);

    // Some drag and drop code removes the element until the user drops it. The
    // order of the other items can change in the meantime.
    first.remove();
    list.append(second);
    await new Promise((resolve) => setTimeout(resolve));
    list.append(first);

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["third", "second", "first"]);
  } finally {
    stop();
  }
});

test("reorders rendered items when another item is in a shadow root", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const list = document.createElement("div");
  const host = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  const third = document.createElement("button");
  list.append(first, second);
  host.attachShadow({ mode: "open" }).append(third);
  document.body.append(list, host);
  const getListedIds = () =>
    store
      .getState()
      .renderedItems.map((item) => item.id)
      .filter((id) => id !== "third");

  try {
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });
    store.renderItem({ id: "third", element: third });

    await expect.poll(getListedIds).toEqual(["first", "second"]);

    list.prepend(second);

    await expect.poll(getListedIds).toEqual(["second", "first"]);
  } finally {
    stop();
  }
});

test("does not observe the document when all items are replaced", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const observe = vi.spyOn(MutationObserver.prototype, "observe");
  const list = document.createElement("div");
  const createItem = (id: string) => {
    const element = document.createElement("button");
    element.id = id;
    return element;
  };
  const previousElements = [createItem("first"), createItem("second")];
  const nextElements = [createItem("third"), createItem("fourth")];
  list.append(...previousElements);
  document.body.append(list);

  try {
    const cleanups = previousElements.map((element) =>
      store.renderItem({ id: element.id, element }),
    );

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second"]);

    // React replaces the elements before the new items register.
    list.replaceChildren(...nextElements);
    await new Promise((resolve) => setTimeout(resolve));
    for (const cleanup of cleanups) {
      cleanup();
    }
    for (const element of nextElements) {
      store.renderItem({ id: element.id, element });
    }

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["third", "fourth"]);

    list.append(...nextElements.toReversed());

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["fourth", "third"]);

    // Observing the whole document would sort the items after each unrelated
    // change.
    const observedNodes = new Set(observe.mock.calls.map(([node]) => node));
    expect([...observedNodes]).toEqual([list]);
  } finally {
    observe.mockRestore();
    stop();
  }
});

test("stops reordering rendered items when a listener stops the store", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const list = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  list.append(first, second);
  document.body.append(list);

  try {
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second"]);

    subscribe(store, ["renderedItems"], stop);
    list.prepend(second);

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["second", "first"]);

    list.prepend(first);
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.getState().renderedItems.map((item) => item.id)).toEqual([
      "second",
      "first",
    ]);
  } finally {
    stop();
  }
});

test("reorders rendered items after they leave a window that closes", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const iframe = document.createElement("iframe");
  const list = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  list.append(first, second);
  document.body.append(iframe);

  try {
    iframe.contentDocument?.body.append(list);
    expect(list.isConnected).toBe(true);
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second"]);

    // A panel that opened in another window can return to the page without
    // registering its items again.
    document.body.append(list);
    iframe.remove();
    await new Promise((resolve) => setTimeout(resolve));
    list.prepend(second);

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["second", "first"]);
  } finally {
    stop();
  }
});

test("reorders rendered items that are direct children of a shadow root", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const host = document.createElement("div");
  const shadowRoot = host.attachShadow({ mode: "open" });
  const first = document.createElement("button");
  const second = document.createElement("button");
  shadowRoot.append(first, second);
  document.body.append(host);

  try {
    store.renderItem({ id: "first", element: first });
    store.renderItem({ id: "second", element: second });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second"]);

    shadowRoot.prepend(second);

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["second", "first"]);
  } finally {
    stop();
  }
});

test("keeps items that register along with a DOM change", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const list = document.createElement("div");
  const first = document.createElement("button");
  const second = document.createElement("button");
  list.append(first);
  document.body.append(list);

  try {
    store.renderItem({ id: "first", element: first });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first"]);

    // The DOM change is observed before the store reacts to the new item.
    list.append(second);
    store.renderItem({ id: "second", element: second });

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(["first", "second"]);
  } finally {
    stop();
  }
});

test("updates rendered items after sorting a large collection", async () => {
  const store = createCollectionStore<{
    id: string;
    element?: HTMLElement | null;
    value?: string;
  }>();
  const stop = init(store);
  const elements = Array.from({ length: 65 }, () =>
    document.createElement("button"),
  );
  document.body.append(...elements);

  try {
    const cleanups = elements
      .map((element, index) => ({ element, id: `item-${index + 1}` }))
      .reverse()
      .map((item) => store.renderItem(item));

    await expect
      .poll(() => store.getState().renderedItems.map((item) => item.id))
      .toEqual(elements.map((_, index) => `item-${index + 1}`));

    const restore = store.renderItem({
      id: "item-33",
      element: elements[32],
      value: "updated",
    });

    await expect
      .poll(() => store.getState().renderedItems[32]?.value)
      .toBe("updated");
    expect(
      store.getState().renderedItems.filter((item) => item.id === "item-33"),
    ).toHaveLength(1);

    restore();
    await expect
      .poll(() => store.getState().renderedItems[32]?.value)
      .toBeUndefined();

    for (const cleanup of cleanups) {
      cleanup();
    }
    await expect.poll(() => store.getState().renderedItems).toEqual([]);
  } finally {
    stop();
  }
});

test("publishes rendered items before the next animation frame", async () => {
  const store = createCollectionStore();
  const stop = init(store);
  const first = document.createElement("button");
  const second = document.createElement("button");
  document.body.append(first, second);

  try {
    store.renderItem({ id: "second", element: second });
    store.renderItem({ id: "first", element: first });

    // Both registrations share the microtask queued by the first one, and the
    // sort publishes inside it. Awaiting a microtask rather than polling is
    // what makes this fail when the publish waits for an animation frame.
    // https://github.com/ariakit/ariakit/issues/3914
    await Promise.resolve();

    expect(store.getState().renderedItems.map((item) => item.id)).toEqual([
      "first",
      "second",
    ]);
  } finally {
    stop();
  }
});
