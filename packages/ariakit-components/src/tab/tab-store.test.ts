import { init, subscribe } from "@ariakit/store";
import { expect, test } from "vitest";
import { createComboboxStore } from "../combobox/combobox-store.ts";
import { createSelectStore } from "../select/select-store.ts";
import { createTabStore } from "./tab-store.ts";

function flushBatch() {
  return new Promise<void>((resolve) => queueMicrotask(resolve));
}

test("gets a panel by tab id", async () => {
  const store = createTabStore();
  const stop = init(store.panels);

  try {
    expect(store.panel("tab-1")).toBeNull();

    const unregisterPanel1 = store.panels.registerItem({
      id: "panel-1",
      tabId: "tab-1",
    });
    const unregisterPanel2 = store.panels.registerItem({
      id: "panel-2",
      tabId: "tab-1",
    });
    await flushBatch();

    expect(store.panel("tab-1")?.id).toBe("panel-1");

    unregisterPanel1();
    await flushBatch();

    expect(store.panel("tab-1")?.id).toBe("panel-2");

    unregisterPanel2();
    await flushBatch();

    expect(store.panel("tab-1")).toBeNull();
  } finally {
    stop();
  }
});

test("keeps panel lookups in items order when panel tab ids change", async () => {
  const store = createTabStore();
  const stop = init(store.panels);

  try {
    const unregisterPanel1 = store.panels.registerItem({
      id: "panel-1",
      tabId: "tab-1",
    });
    const unregisterPanel2 = store.panels.registerItem({
      id: "panel-2",
      tabId: "tab-2",
    });
    await flushBatch();

    expect(store.panel("tab-1")?.id).toBe("panel-1");
    expect(store.panel("tab-2")?.id).toBe("panel-2");

    const restorePanel1 = store.panels.registerItem({
      id: "panel-1",
      tabId: "tab-2",
    });
    await flushBatch();

    expect(store.panel("tab-1")).toBeNull();
    expect(store.panel("tab-2")?.id).toBe("panel-1");

    restorePanel1();
    await flushBatch();

    expect(store.panel("tab-1")?.id).toBe("panel-1");
    expect(store.panel("tab-2")?.id).toBe("panel-2");

    unregisterPanel1();
    unregisterPanel2();
  } finally {
    stop();
  }
});

test("tracks renderItem updates used by orphan panel assignment", async () => {
  const store = createTabStore();
  const stop = init(store.panels);

  try {
    const unrenderPanel = store.panels.renderItem({ id: "panel-1" });
    await flushBatch();

    expect(store.panel("tab-1")).toBeNull();

    store.panels.renderItem({ id: "panel-1", tabId: "tab-1" });
    await flushBatch();

    expect(store.panel("tab-1")?.id).toBe("panel-1");

    unrenderPanel();
    await flushBatch();

    expect(store.panel("tab-1")).toBeNull();
  } finally {
    stop();
  }
});

// Components read the pair when the rendered panels change. A later update
// would render all the tabs and panels again.
test("pairs panels without a tab id in the update that publishes them", async () => {
  const store = createTabStore();
  const stop = init(store);
  const stopPanels = init(store.panels);
  const panelIds: Array<string | undefined> = [];
  const unsubscribe = subscribe(store.panels, ["renderedItems"], () => {
    panelIds.push(store.panel("tab-2")?.id);
  });

  try {
    store.renderItem({ id: "tab-1" });
    store.renderItem({ id: "tab-2" });
    store.panels.renderItem({ id: "panel-1" });
    store.panels.renderItem({ id: "panel-2" });
    await flushBatch();

    expect(panelIds[0]).toBe("panel-2");
    expect(store.panels.item("panel-2")).toMatchObject({ tabId: "tab-2" });

    await flushBatch();

    expect(store.panel("tab-1")?.id).toBe("panel-1");
    expect(store.panel("tab-2")?.id).toBe("panel-2");
  } finally {
    unsubscribe();
    stopPanels();
    stop();
  }
});

test("tracks explicit panel item state updates", () => {
  const store = createTabStore();

  store.panels.setState("items", [{ id: "panel-1", tabId: "tab-1" }]);

  expect(store.panel("tab-1")?.id).toBe("panel-1");

  store.panels.setState("items", [
    { id: "panel-1", tabId: "tab-1" },
    { id: "panel-2", tabId: "tab-1" },
  ]);

  expect(store.panel("tab-1")?.id).toBe("panel-1");

  store.panels.setState("items", []);

  expect(store.panel("tab-1")).toBeNull();
});

test("syncs activeId on the first setSelectedId with a select parent", async () => {
  const select = createSelectStore();
  const store = createTabStore({
    composite: select,
    defaultSelectedId: "tab-1",
  });
  const stop = init(store);

  try {
    store.setSelectedId("tab-2");
    await flushBatch();

    expect(store.getState().selectedId).toBe("tab-2");
    expect(store.getState().activeId).toBe("tab-2");
  } finally {
    stop();
  }
});

test("syncs activeId on the first setSelectedId after a popover toggle", async () => {
  const select = createSelectStore();
  const store = createTabStore({
    composite: select,
    defaultSelectedId: "tab-1",
  });
  const stop = init(store);

  try {
    select.setOpen(true);
    select.setOpen(false);
    await flushBatch();

    store.setSelectedId("tab-2");
    await flushBatch();

    expect(store.getState().activeId).toBe("tab-2");
  } finally {
    stop();
  }
});

test("skips the activeId sync when restoring selectedId on popover toggle", async () => {
  const select = createSelectStore();
  const store = createTabStore({
    composite: select,
    defaultSelectedId: "tab-1",
  });
  const stop = init(store);

  try {
    store.setSelectedId("tab-2");
    await flushBatch();

    select.setOpen(true);
    await flushBatch();

    expect(store.getState().selectedId).toBe("tab-1");
    expect(store.getState().activeId).toBe("tab-2");
  } finally {
    stop();
  }
});

test("syncs activeId when a restore shares a flush with a later setSelectedId", async () => {
  const select = createSelectStore();
  const store = createTabStore({
    composite: select,
    defaultSelectedId: "tab-1",
  });
  const stop = init(store);

  try {
    store.setSelectedId("tab-2");
    await flushBatch();

    select.setOpen(true);
    store.setSelectedId("tab-3");
    await flushBatch();

    expect(store.getState().selectedId).toBe("tab-3");
    expect(store.getState().activeId).toBe("tab-3");
  } finally {
    stop();
  }
});

test("does not inherit selectOnMove from a parent combobox", async () => {
  const combobox = createComboboxStore();
  const store = createTabStore({
    composite: combobox,
    combobox,
    defaultItems: [{ id: "tab-1" }, { id: "tab-2" }],
    defaultSelectedId: "tab-1",
  });
  const stop = init(store);

  try {
    expect(combobox.getState().selectOnMove).toBe(false);
    expect(store.getState().selectOnMove).toBe(true);

    store.move("tab-2");
    await flushBatch();

    expect(store.getState().selectedId).toBe("tab-2");
    expect(combobox.getState().selectOnMove).toBe(false);
  } finally {
    stop();
  }
});

test("preserves the selected tab when a combobox value is selected", async () => {
  const combobox = createComboboxStore();
  const store = createTabStore({
    composite: combobox,
    combobox,
    defaultSelectedId: "tab-1",
  });
  const stop = init(store);

  try {
    combobox.setOpen(true);
    await flushBatch();

    store.setSelectedId("tab-2");
    combobox.setState("selectedValue", "value");
    await flushBatch();

    combobox.setOpen(false);
    await flushBatch();

    expect(store.getState().selectedId).toBe("tab-2");
  } finally {
    stop();
  }
});

test("preserves the selected tab when the combobox is only passed as the parent composite", async () => {
  const combobox = createComboboxStore();
  const store = createTabStore({
    composite: combobox,
    defaultSelectedId: "tab-1",
  });
  const stop = init(store);

  try {
    combobox.setOpen(true);
    await flushBatch();

    combobox.setValue("a");
    await flushBatch();

    store.setSelectedId("tab-2");
    combobox.setState("selectedValue", "value");
    await flushBatch();

    combobox.setOpen(false);
    await flushBatch();

    expect(store.getState().selectedId).toBe("tab-2");
  } finally {
    stop();
  }
});

test("does not leak a restore armed right before the store is destroyed", async () => {
  const combobox = createComboboxStore({ defaultOpen: true });
  const store = createTabStore({ combobox, defaultSelectedId: "tab-1" });
  const stop = init(store);

  try {
    combobox.setState("selectedValue", "value");
    store.setSelectedId("tab-2");
    await flushBatch();

    expect(store.getState().activeId).toBe("tab-2");

    combobox.setOpen(false);
    stop();
    await flushBatch();
  } finally {
    stop();
  }

  const restart = init(store);

  try {
    await flushBatch();
    expect(store.getState().selectedId).toBe("tab-1");

    store.setSelectedId("tab-3");
    await flushBatch();

    expect(store.getState().selectedId).toBe("tab-3");
    expect(store.getState().activeId).toBe("tab-3");
  } finally {
    restart();
  }
});
