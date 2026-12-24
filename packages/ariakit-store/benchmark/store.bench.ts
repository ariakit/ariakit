import {
  batch,
  createStore,
  init,
  mergeStore,
  omit,
  pick,
  setup,
  subscribe,
  sync,
} from "@ariakit/store";
import { test } from "vitest";

interface BenchmarkItem {
  id: string;
  value: string;
  disabled?: boolean;
}

interface BenchmarkState {
  activeId: string | null;
  activeValue?: string;
  animating: boolean;
  anchorElement: unknown;
  arrowElement: unknown;
  compositeElement: unknown;
  baseElement: unknown;
  busy: boolean;
  contentElement: unknown;
  count: number;
  disabled: boolean;
  disclosureElement: unknown;
  focused: boolean;
  focusLoop: boolean;
  focusWrap: boolean;
  items: BenchmarkItem[];
  mounted: boolean;
  moves: number;
  open: boolean;
  popoverElement: unknown;
  renderedItems: BenchmarkItem[];
  rtl: boolean;
  selectedId: string | null;
  value: string;
}

// CI compares these benchmarks across paired baseline/current rounds with a
// ±10% significance gate (see `ariakit-scripts perf-compare --node`). This
// 1500/400ms budget was validated to stay well under that gate for unchanged
// code; re-validate run-to-run noise before reducing it further.
const options = {
  time: 1500,
  warmupTime: 400,
};

const itemIds = Array.from({ length: 100 }, (_, index) => `item-${index}`);
const items = itemIds.map((id) => ({ id, value: id }));
const itemById = new Map(items.map((item) => [item.id, item]));

const initialState: BenchmarkState = {
  activeId: null,
  activeValue: undefined,
  animating: false,
  anchorElement: null,
  arrowElement: null,
  compositeElement: null,
  baseElement: null,
  busy: false,
  contentElement: null,
  count: 0,
  disabled: false,
  disclosureElement: null,
  focused: false,
  focusLoop: true,
  focusWrap: true,
  items,
  mounted: false,
  moves: 0,
  open: false,
  popoverElement: null,
  renderedItems: items,
  rtl: false,
  selectedId: null,
  value: "",
};

let sink: unknown;
let counter = 0;

function consume(value: unknown) {
  sink = value;
}

function nextValue() {
  counter += 1;
  return counter;
}

function createBenchmarkStore(count = 0) {
  return createStore({ ...initialState, count });
}

function getItem(id: string | null) {
  if (id == null) return;
  return itemById.get(id);
}

function setupBenchmarkDerivedState(
  store: ReturnType<typeof createBenchmarkStore>,
) {
  setup(store, () =>
    sync(store, ["open", "animating"], (state) => {
      store.setState("mounted", state.open || state.animating);
    }),
  );

  setup(store, () =>
    sync(store, ["moves", "activeId"], (state, prevState) => {
      if (state.moves !== prevState.moves) return;
      store.setState("activeValue", undefined);
    }),
  );

  setup(store, () =>
    batch(store, ["moves", "renderedItems"], (state, prevState) => {
      if (state.moves === prevState.moves) return;
      const { activeId } = store.getState();
      const activeItem = getItem(activeId);
      store.setState("activeValue", activeItem?.value);
    }),
  );
}

function createMergedStoreChain(count = 0) {
  const externalStore = createBenchmarkStore(count);
  const tagStore = createBenchmarkStore(count);
  const popoverStore = createBenchmarkStore(count);
  // Keep a direct parent store to model component stores that extend composite
  // state alongside merged external state.
  const compositeStore = createBenchmarkStore(count);

  const mergedStore = mergeStore(
    externalStore,
    pick(tagStore, ["value", "rtl"]),
    omit(popoverStore, [
      "arrowElement",
      "anchorElement",
      "compositeElement",
      "baseElement",
      "contentElement",
      "disclosureElement",
      "items",
      "popoverElement",
      "renderedItems",
    ]),
  );

  const state: BenchmarkState = {
    ...initialState,
    ...mergedStore.getState(),
    count,
    activeId: itemIds[0] ?? null,
  };

  const store = createStore(state, compositeStore, mergedStore);

  setupBenchmarkDerivedState(store);

  return { externalStore, popoverStore, store, tagStore };
}

function flushBatch() {
  return new Promise<void>((resolve) => queueMicrotask(resolve));
}

const readStore = createBenchmarkStore();
const updateStore = createBenchmarkStore();
const selectedSubscribersStore = createBenchmarkStore();
const unrelatedSubscribersStore = createBenchmarkStore();
const reactSubscribersStore = createBenchmarkStore();
const cancelDuringUpdateStore = createBenchmarkStore();
const batchStore = createBenchmarkStore();
const cascadingStore = createBenchmarkStore();
const parentStore = createBenchmarkStore();
const syncedStore = createStore({ ...initialState }, parentStore);
const mergedChain = createMergedStoreChain();

for (let i = 0; i < 200; i += 1) {
  subscribe(selectedSubscribersStore, ["count"], (state) => {
    consume(state.count);
  });
  subscribe(unrelatedSubscribersStore, ["activeId"], (state) => {
    consume(state.activeId);
  });
  subscribe(reactSubscribersStore, null, () => {
    consume(counter);
  });
}

// A composite item can add a listener and remove it in the same update when it
// scrolls into view, while every item of the list listens to the same key.
for (let i = 0; i < 200; i += 1) {
  subscribe(cancelDuringUpdateStore, ["activeId", "items"], (state) => {
    consume(state.activeId);
  });
}
subscribe(cancelDuringUpdateStore, ["activeId"], () => {
  const unsubscribe = subscribe(cancelDuringUpdateStore, ["activeId"], consume);
  unsubscribe();
});

batch(batchStore, ["count", "value"], (state) => {
  consume(state.count);
});

setupBenchmarkDerivedState(cascadingStore);

init(syncedStore);
init(cascadingStore);
init(mergedChain.store);

test("create store", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, () => {
    const store = createBenchmarkStore(nextValue());
    consume(store.getState());
  }).run(options);
});

test("read state", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, () => {
    consume(readStore.getState());
  }).run(options);
});

test("set state", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, async () => {
    updateStore.setState("count", nextValue());
    await flushBatch();
    consume(updateStore.getState().count);
  }).run(options);
});

test(
  "set state with selected subscribers",
  { tags: "@ci" },
  async ({ bench, task }) => {
    await bench(task.name, async () => {
      selectedSubscribersStore.setState("count", nextValue());
      await flushBatch();
    }).run(options);
  },
);

test(
  "set state with unrelated subscribers",
  { tags: "@ci" },
  async ({ bench, task }) => {
    await bench(task.name, async () => {
      unrelatedSubscribersStore.setState("count", nextValue());
      await flushBatch();
      consume(unrelatedSubscribersStore.getState().count);
    }).run(options);
  },
);

test("batch multiple updates", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, async () => {
    const value = nextValue();
    batchStore.setState("count", value);
    batchStore.setState("value", String(value));
    await flushBatch();
  }).run(options);
});

test("set synced child state", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, async () => {
    syncedStore.setState("count", nextValue());
    await flushBatch();
    consume(parentStore.getState().count);
  }).run(options);
});

test("set synced source state", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, async () => {
    parentStore.setState("count", nextValue());
    await flushBatch();
    consume(syncedStore.getState().count);
  }).run(options);
});

test(
  "set state with React subscribers",
  { tags: "@ci" },
  async ({ bench, task }) => {
    await bench(task.name, async () => {
      reactSubscribersStore.setState("count", nextValue());
      await flushBatch();
    }).run(options);
  },
);

test(
  "remove a listener during an update",
  { tags: "@ci" },
  async ({ bench, task }) => {
    await bench(task.name, async () => {
      cancelDuringUpdateStore.setState(
        "activeId",
        itemIds[nextValue() % itemIds.length] ?? null,
      );
      await flushBatch();
    }).run(options);
  },
);

test("cascade setup listeners", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, async () => {
    const value = nextValue();
    cascadingStore.setState("open", value % 2 === 0);
    cascadingStore.setState(
      "activeId",
      itemIds[value % itemIds.length] ?? null,
    );
    cascadingStore.setState("moves", value);
    await flushBatch();
    consume(cascadingStore.getState().activeValue);
  }).run(options);
});

test("create picked store", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, () => {
    const store = createBenchmarkStore(nextValue());
    const pickedStore = pick(store, ["count", "open", "value"]);
    const cleanup = init(pickedStore);
    consume(pickedStore?.getState());
    cleanup?.();
  }).run(options);
});

test(
  "initialize merged store chain",
  { tags: "@ci" },
  async ({ bench, task }) => {
    await bench(task.name, () => {
      const { store } = createMergedStoreChain(nextValue());
      const cleanup = init(store);
      consume(store.getState());
      cleanup();
    }).run(options);
  },
);

test("merge stores", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, () => {
    const firstStore = createStore({
      ...initialState,
      count: nextValue(),
      open: false,
    });
    const secondStore = createStore({
      ...initialState,
      mounted: true,
      value: "value",
    });
    consume(mergeStore(firstStore, secondStore).getState());
  }).run(options);
});

test("set merged source state", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, async () => {
    mergedChain.externalStore.setState("count", nextValue());
    await flushBatch();
    consume(mergedChain.store.getState().count);
  }).run(options);
});

test(
  "set merged picked source state",
  { tags: "@ci" },
  async ({ bench, task }) => {
    await bench(task.name, async () => {
      mergedChain.tagStore.setState("value", String(nextValue()));
      await flushBatch();
      consume(mergedChain.store.getState().value);
    }).run(options);
  },
);

test(
  "set merged omitted source state",
  { tags: "@ci" },
  async ({ bench, task }) => {
    await bench(task.name, async () => {
      // Use a non-derived popover key so this isolates omit propagation.
      mergedChain.popoverStore.setState("focused", nextValue() % 2 === 0);
      await flushBatch();
      consume(mergedChain.store.getState().focused);
    }).run(options);
  },
);

test("set merged derived state", { tags: "@ci" }, async ({ bench, task }) => {
  await bench(task.name, async () => {
    const value = nextValue();
    mergedChain.store.setState("open", value % 2 === 0);
    mergedChain.store.setState(
      "activeId",
      itemIds[value % itemIds.length] ?? null,
    );
    mergedChain.store.setState("moves", value);
    await flushBatch();
    consume(mergedChain.store.getState().activeValue);
  }).run(options);
});

export { sink };
