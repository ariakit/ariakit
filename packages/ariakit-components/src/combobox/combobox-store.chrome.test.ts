import { createStore, init } from "@ariakit/store";
import { expect, test } from "vitest";
import { createCompositeStore } from "../composite/composite-store.ts";
import { createComboboxStore } from "./combobox-store.ts";

test("throws on cross-alias defaults with connected stores", () => {
  const legacySource = createStore({ value: "Apple" });
  expect(() =>
    createComboboxStore({
      store: legacySource,
      defaultInputValue: "Banana",
    }),
  ).toThrow("Passing a store prop in conjunction with a default state");

  const source = createStore({ inputValue: "Apple" });
  expect(() =>
    createComboboxStore({
      store: source,
      defaultValue: "Banana",
    }),
  ).toThrow("Passing a store prop in conjunction with a default state");
});

test("supports input value aliases", () => {
  const store = createComboboxStore({
    inputValue: "Apple",
    value: "Deprecated",
  });
  const stop = init(store);

  expect(store.getState().inputValue).toBe("Apple");
  expect(store.getState().value).toBe("Apple");

  store.setInputValue("Banana");
  expect(store.getState().inputValue).toBe("Banana");
  expect(store.getState().value).toBe("Banana");

  store.setValue("Orange");
  expect(store.getState().inputValue).toBe("Orange");
  expect(store.getState().value).toBe("Orange");

  store.setState("inputValue", "Grape");
  expect(store.getState().inputValue).toBe("Grape");
  expect(store.getState().value).toBe("Grape");

  store.setState("value", "Strawberry");
  expect(store.getState().inputValue).toBe("Strawberry");
  expect(store.getState().value).toBe("Strawberry");

  store.resetInputValue();
  expect(store.getState().inputValue).toBe("Apple");
  expect(store.getState().value).toBe("Apple");

  store.setInputValue("Watermelon");
  store.resetValue();
  expect(store.getState().inputValue).toBe("Apple");
  expect(store.getState().value).toBe("Apple");
  stop();
});

test("syncs input value aliases with connected stores", () => {
  const legacySource = createStore({ value: "Apple" });
  const legacyStore = createComboboxStore({ store: legacySource });
  const stopLegacyStore = init(legacyStore);

  expect(legacyStore.getState().inputValue).toBe("Apple");

  legacySource.setState("value", "Banana");
  expect(legacyStore.getState().inputValue).toBe("Banana");

  legacyStore.setInputValue("Orange");
  expect(legacySource.getState().value).toBe("Orange");
  stopLegacyStore();

  const source = createStore({ inputValue: "Grape" });
  const store = createComboboxStore({ store: source });
  const stopStore = init(store);

  expect(store.getState().value).toBe("Grape");

  source.setState("inputValue", "Strawberry");
  expect(store.getState().value).toBe("Strawberry");

  store.setValue("Watermelon");
  expect(source.getState().inputValue).toBe("Watermelon");
  stopStore();
});

test("syncs the combobox element with the anchor element", () => {
  const store = createComboboxStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");
  const combobox = document.createElement("input");
  const nextCombobox = document.createElement("input");
  const anchor = document.createElement("div");

  store.setDisclosureElement(disclosure);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setCompositeElement(combobox);
  expect(store.getState().anchorElement).toBe(combobox);

  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(combobox);

  store.setAnchorElement(anchor);
  store.setCompositeElement(nextCombobox);
  expect(store.getState().anchorElement).toBe(anchor);

  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(nextCombobox);

  store.setCompositeElement(null);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  stop();
});

test("preserves an anchor that later becomes the disclosure", () => {
  const store = createComboboxStore();
  const stop = init(store);
  const anchor = document.createElement("a");
  const disclosure = document.createElement("button");

  store.setAnchorElement(anchor);
  store.setDisclosureElement(anchor);
  store.setDisclosureElement(disclosure);

  expect(store.getState().anchorElement).toBe(anchor);
  stop();
});

test("preserves an explicit anchor matching a previous fallback", () => {
  const store = createComboboxStore();
  const stop = init(store);
  const combobox = document.createElement("input");
  const nextCombobox = document.createElement("input");
  const anchor = document.createElement("div");

  store.setCompositeElement(combobox);
  store.setAnchorElement(anchor);
  store.setCompositeElement(nextCombobox);
  store.setAnchorElement(combobox);

  expect(store.getState().anchorElement).toBe(combobox);
  stop();
});

// https://github.com/ariakit/ariakit/issues/8906
test.each([
  ["composite", "setCompositeElement"],
  ["select", "setSelectElement"],
  ["disclosure", "setDisclosureElement"],
] as const)(
  "preserves an explicit anchor matching the current %s fallback",
  (_, setElement) => {
    const store = createComboboxStore();
    const stop = init(store);
    const element = document.createElement("button");
    const nextElement = document.createElement("button");

    store[setElement](element);
    store.setAnchorElement(element);
    store[setElement](nextElement);
    expect(store.getState().anchorElement).toBe(element);

    store[setElement](null);
    expect(store.getState().anchorElement).toBe(element);

    store[setElement](nextElement);
    store.setAnchorElement(null);
    expect(store.getState().anchorElement).toBe(nextElement);

    store[setElement](element);
    expect(store.getState().anchorElement).toBe(element);
    stop();
  },
);

// https://github.com/ariakit/ariakit/issues/8906
test("preserves an explicit anchor when reinitialized", () => {
  const store = createComboboxStore();
  const combobox = document.createElement("input");
  const nextCombobox = document.createElement("input");
  const stop = init(store);

  store.setCompositeElement(combobox);
  store.setAnchorElement(combobox);
  stop();
  store.setCompositeElement(nextCombobox);

  const nextStop = init(store);
  expect(store.getState().anchorElement).toBe(combobox);

  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(nextCombobox);
  nextStop();
});

// https://github.com/ariakit/ariakit/issues/8906
test.each([
  ["child", "parent"],
  ["parent", "child"],
] as const)(
  "preserves an explicit anchor set on a linked %s store",
  (owner, other) => {
    const parent = createComboboxStore();
    const child = createComboboxStore({ store: parent });
    const stores = { parent, child };
    const stop = init(child);
    const combobox = document.createElement("input");
    const nextCombobox = document.createElement("input");

    stores[other].setCompositeElement(combobox);
    stores[owner].setAnchorElement(combobox);
    stores[other].setCompositeElement(nextCombobox);
    expect(parent.getState().anchorElement).toBe(combobox);
    expect(child.getState().anchorElement).toBe(combobox);

    stores[other].setAnchorElement(null);
    expect(parent.getState().anchorElement).toBe(nextCombobox);
    expect(child.getState().anchorElement).toBe(nextCombobox);
    stop();
  },
);

// Refs set elements before the effects that initialize linked stores.
// https://github.com/ariakit/ariakit/issues/8906
test.each(["child", "parent"] as const)(
  "preserves an explicit anchor set on the %s before linked stores initialize",
  (owner) => {
    const parent = createComboboxStore();
    const child = createComboboxStore({ store: parent });
    const stores = { parent, child };
    const anchor = document.createElement("div");
    const combobox = document.createElement("input");
    const nextCombobox = document.createElement("input");

    child.setCompositeElement(combobox);
    stores[owner].setAnchorElement(anchor);
    const stopChild = init(child);
    const stopParent = init(parent);
    expect(parent.getState().anchorElement).toBe(anchor);
    expect(child.getState().anchorElement).toBe(anchor);

    child.setCompositeElement(nextCombobox);
    expect(parent.getState().anchorElement).toBe(anchor);
    expect(child.getState().anchorElement).toBe(anchor);

    stores[owner].setAnchorElement(null);
    expect(parent.getState().anchorElement).toBe(nextCombobox);
    expect(child.getState().anchorElement).toBe(nextCombobox);
    stopParent();
    stopChild();
  },
);

// A linked store doesn't receive the parent changes until it initializes.
// https://github.com/ariakit/ariakit/issues/8906
test("sets and clears an explicit anchor on an outdated linked store", () => {
  const parent = createComboboxStore();
  const stop = init(parent);
  const combobox = document.createElement("input");
  const nextCombobox = document.createElement("input");

  parent.setCompositeElement(combobox);
  const child = createComboboxStore({ store: parent });
  parent.setCompositeElement(nextCombobox);
  child.setAnchorElement(combobox);
  expect(parent.getState().anchorElement).toBe(combobox);

  child.setAnchorElement(null);
  expect(parent.getState().anchorElement).toBe(nextCombobox);

  parent.setCompositeElement(combobox);
  const stopChild = init(child);
  expect(parent.getState().anchorElement).toBe(combobox);
  expect(child.getState().anchorElement).toBe(combobox);
  stopChild();
  stop();
});

// https://github.com/ariakit/ariakit/issues/8906
test.each(["setAnchorElement", "setState"] as const)(
  "follows the composite fallback after %s clears an explicit anchor",
  (method) => {
    const parent = createComboboxStore();
    const store = createComboboxStore({ store: parent });
    const stop = init(store);
    const disclosure = document.createElement("button");
    const combobox = document.createElement("input");
    const nextCombobox = document.createElement("input");
    const anchor = document.createElement("div");

    store.setDisclosureElement(disclosure);
    store.setCompositeElement(combobox);
    store.setAnchorElement(anchor);
    if (method === "setState") {
      store.setState("anchorElement", null);
    } else {
      store.setAnchorElement(null);
    }
    expect(parent.getState().anchorElement).toBe(combobox);
    expect(store.getState().anchorElement).toBe(combobox);

    store.setCompositeElement(nextCombobox);
    expect(parent.getState().anchorElement).toBe(nextCombobox);
    expect(store.getState().anchorElement).toBe(nextCombobox);
    stop();
  },
);

test("updates the combobox fallback when reinitialized", () => {
  const store = createComboboxStore();
  const firstCombobox = document.createElement("input");
  const nextCombobox = document.createElement("input");
  const stop = init(store);

  store.setCompositeElement(firstCombobox);
  expect(store.getState().anchorElement).toBe(firstCombobox);
  stop();

  store.setCompositeElement(nextCombobox);
  expect(store.getState().anchorElement).toBe(firstCombobox);

  const nextStop = init(store);
  expect(store.getState().anchorElement).toBe(nextCombobox);
  nextStop();
});

test("supports an inherited deprecated base element", () => {
  const combobox = document.createElement("input");
  const nextCombobox = document.createElement("input");
  const source = createStore({
    anchorElement: combobox,
    baseElement: combobox,
  });
  const store = createComboboxStore({ store: source });
  const stop = init(store);

  expect(store.getState().compositeElement).toBe(combobox);
  store.setCompositeElement(nextCombobox);

  expect(store.getState().anchorElement).toBe(nextCombobox);
  stop();
});

test("uses the select as the composite and anchor fallback", () => {
  const store = createComboboxStore();
  const stop = init(store);
  const select = document.createElement("button");
  const input = document.createElement("input");

  store.setSelectElement(select);
  expect(store.getState().compositeElement).toBe(select);
  expect(store.getState().anchorElement).toBe(select);

  store.setCompositeElement(input);
  expect(store.getState().compositeElement).toBe(input);
  expect(store.getState().anchorElement).toBe(select);

  store.setCompositeElement(null);
  expect(store.getState().compositeElement).toBe(select);

  store.setSelectElement(null);
  expect(store.getState().compositeElement).toBeNull();
  expect(store.getState().anchorElement).toBeNull();
  stop();
});

test("selects the first item when a select is rendered", async () => {
  const store = createComboboxStore({
    defaultItems: [
      { id: "disabled", value: "Disabled", disabled: true },
      { id: "apple", value: "Apple" },
    ],
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("Apple");
  expect(store.getState().activeId).toBe("apple");
  stop();
});

test("resolves the selected item when the store starts open", async () => {
  const store = createComboboxStore({
    defaultItems: [
      { id: "apple", value: "Apple" },
      { id: "banana", value: "Banana" },
    ],
    defaultSelectedValue: "Banana",
    defaultOpen: true,
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  await Promise.resolve();

  expect(store.getState().activeId).toBe("banana");
  stop();
});

test("resolves the selected item when it registers after opening", async () => {
  const store = createComboboxStore({
    defaultItems: [{ id: "apple", value: "Apple" }],
    defaultSelectedValue: "Banana",
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  store.show();
  store.setState("mounted", true);
  store.registerItem({ id: "banana", value: "Banana" });
  await Promise.resolve();

  expect(store.getState().activeId).toBe("banana");
  stop();
});

test("preserves the active item when the selection registers after hover", async () => {
  const store = createComboboxStore({
    defaultItems: [{ id: "apple", value: "Apple" }],
    defaultSelectedValue: "Banana",
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  store.show();
  store.setState("mounted", true);
  store.setActiveId("apple");
  expect(store.getState().moves).toBe(0);

  store.registerItem({ id: "banana", value: "Banana" });
  await Promise.resolve();

  expect(store.getState().activeId).toBe("apple");
  stop();
});

test("preserves an explicit empty selected value", () => {
  const store = createComboboxStore({
    defaultItems: [{ id: "apple", value: "Apple" }],
    defaultSelectedValue: "",
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));

  expect(store.getState().selectedValue).toBe("");
  stop();
});

test("preserves a selected value set before the select is rendered", async () => {
  const store = createComboboxStore({
    defaultItems: [
      { id: "apple", value: "Apple" },
      { id: "banana", value: "Banana" },
    ],
  });
  const stop = init(store);

  store.setSelectedValue("Banana");
  store.setSelectElement(document.createElement("button"));
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("Banana");
  stop();
});

test("preserves an explicit empty selected value before items load", async () => {
  const store = createComboboxStore();
  const stop = init(store);

  store.setSelectedValue("");
  store.setSelectElement(document.createElement("button"));
  store.setState("items", [{ id: "apple", value: "Apple" }]);
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("");
  stop();
});

test("preserves an empty selected value set with setState", async () => {
  const store = createComboboxStore();
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  store.setState("selectedValue", "");
  store.setState("items", [{ id: "apple", value: "Apple" }]);
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("");
  stop();
});

test("does not select the first item without a select element", async () => {
  const store = createComboboxStore({
    defaultItems: [{ id: "apple", value: "Apple" }],
  });
  const stop = init(store);

  store.setInputElement(document.createElement("input"));
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("");
  stop();
});

test("uses select defaults while a select is rendered", () => {
  const store = createComboboxStore();
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));

  expect(store.getState().focusLoop).toBe(false);
  expect(store.getState().focusWrap).toBe(false);
  expect(store.getState().compositeElementInFocusOrder).toBe(false);
  expect(store.getState().resetValueOnSelect).toBe(true);

  store.setSelectElement(null);

  expect(store.getState().focusLoop).toBe(true);
  expect(store.getState().focusWrap).toBe(true);
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  expect(store.getState().resetValueOnSelect).toBe(false);
  stop();
});

test("preserves explicit options in select mode", () => {
  const store = createComboboxStore({
    focusLoop: true,
    focusWrap: true,
    compositeElementInFocusOrder: true,
    resetValueOnSelect: false,
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));

  expect(store.getState().focusLoop).toBe(true);
  expect(store.getState().focusWrap).toBe(true);
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  expect(store.getState().resetValueOnSelect).toBe(false);
  stop();
});

test("preserves composite options changed while a select is rendered", () => {
  const store = createComboboxStore();
  const stop = init(store);

  store.setState("focusLoop", false);
  store.setState("focusWrap", false);
  store.setState("compositeElementInFocusOrder", false);

  store.setSelectElement(document.createElement("button"));

  store.setState("focusLoop", true);
  store.setState("focusWrap", true);
  store.setState("compositeElementInFocusOrder", true);

  store.setSelectElement(null);

  expect(store.getState().focusLoop).toBe(true);
  expect(store.getState().focusWrap).toBe(true);
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  stop();
});

test("preserves same-value composite options set in select mode", () => {
  const store = createComboboxStore();
  const stop = init(store);
  const select = document.createElement("button");

  store.setSelectElement(select);
  store.setState("focusLoop", false);
  store.setState("focusWrap", false);
  store.setState("compositeElementInFocusOrder", false);
  store.setState("resetValueOnSelect", true);
  store.setSelectElement(null);

  expect(store.getState().focusLoop).toBe(false);
  expect(store.getState().focusWrap).toBe(false);
  expect(store.getState().compositeElementInFocusOrder).toBe(false);
  expect(store.getState().resetValueOnSelect).toBe(true);

  store.setSelectElement(select);
  store.setState("focusLoop", true);
  store.setState("focusWrap", true);
  store.setState("compositeElementInFocusOrder", true);
  store.setState("resetValueOnSelect", false);
  store.setSelectElement(null);

  expect(store.getState().focusLoop).toBe(true);
  expect(store.getState().focusWrap).toBe(true);
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  expect(store.getState().resetValueOnSelect).toBe(false);

  store.setSelectElement(select);

  expect(store.getState().focusLoop).toBe(true);
  expect(store.getState().focusWrap).toBe(true);
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  expect(store.getState().resetValueOnSelect).toBe(false);
  stop();
});

test("preserves an orientation set while a select is rendered", () => {
  const store = createComboboxStore();
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  store.setState("focusLoop", "vertical");
  store.setState("focusWrap", "horizontal");
  store.setSelectElement(null);

  expect(store.getState().focusLoop).toBe("vertical");
  expect(store.getState().focusWrap).toBe("horizontal");
  stop();
});

test("sets the selected value when moving while the select is closed", async () => {
  const store = createComboboxStore({
    defaultItems: [
      { id: "apple", value: "Apple" },
      { id: "banana", value: "Banana" },
    ],
    defaultSelectedValue: "Apple",
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  store.move("banana");
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("Banana");
  stop();
});

test("does not set the selected value when moving on a multi-selectable store", async () => {
  const store = createComboboxStore({
    defaultItems: [
      { id: "apple", value: "Apple" },
      { id: "banana", value: "Banana" },
    ],
    defaultSelectedValue: ["Apple"],
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  store.move("banana");
  await Promise.resolve();

  expect(store.getState().selectedValue).toEqual(["Apple"]);
  stop();
});

test("sets the selected value on open moves only when enabled", async () => {
  const store = createComboboxStore({
    defaultItems: [
      { id: "apple", value: "Apple" },
      { id: "banana", value: "Banana" },
    ],
    defaultSelectedValue: "Apple",
  });
  const stop = init(store);

  store.setSelectElement(document.createElement("button"));
  store.show();
  store.move("banana");
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("Apple");

  store.setState("selectOnMove", true);
  await Promise.resolve();

  expect(store.getState().selectedValue).toBe("Banana");
  stop();
});

// https://github.com/ariakit/ariakit/issues/9056
test("keeps the active value when the ID of the active item changes", async () => {
  const list = document.createElement("div");
  const apple = list.appendChild(document.createElement("div"));
  const banana = list.appendChild(document.createElement("div"));
  const store = createComboboxStore();
  const stop = init(store);
  const unrenderApple = store.renderItem({
    id: "local-apple",
    element: apple,
    value: "Apple",
  });
  store.renderItem({ id: "banana", element: banana, value: "Banana" });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(2);
  store.move("local-apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  unrenderApple();
  store.renderItem({ id: "apple", element: apple, value: "Apple" });
  await expect.poll(() => store.getState().activeId).toBe("apple");
  expect(store.getState().activeValue).toBe("Apple");

  // Another item that becomes active without a move, such as on hover, still
  // resets the value.
  store.setActiveId("banana");
  expect(store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/issues/9056
test("resets the active value when another item takes the active element", async () => {
  const element = document.createElement("div");
  const store = createComboboxStore({
    defaultItems: [
      { id: "apple", value: "Apple" },
      { id: "banana", value: "Banana" },
    ],
  });
  const stop = init(store);
  const unrenderApple = store.renderItem({
    id: "apple",
    element,
    value: "Apple",
  });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  unrenderApple();
  store.renderItem({ id: "banana", element, value: "Banana" });
  await expect.poll(() => store.getState().renderedItems[0]?.id).toBe("banana");
  store.setActiveId("banana");
  expect(store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/issues/9056
test("keeps the active value when the item registers after the move and its ID changes", async () => {
  const element = document.createElement("div");
  const store = createComboboxStore();
  const stop = init(store);
  store.move("local-apple");
  const unrenderApple = store.renderItem({
    id: "local-apple",
    element,
    value: "Apple",
  });
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  unrenderApple();
  store.renderItem({ id: "apple", element, value: "Apple" });
  await expect.poll(() => store.getState().activeId).toBe("apple");
  expect(store.getState().activeValue).toBe("Apple");
  stop();
});

// https://github.com/ariakit/ariakit/issues/9056
test("resets the active value when the ID changes after the value of the active item", async () => {
  const element = document.createElement("div");
  const store = createComboboxStore();
  const stop = init(store);
  let unrender = store.renderItem({
    id: "local-apple",
    element,
    value: "Apple",
  });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("local-apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  unrender();
  unrender = store.renderItem({
    id: "local-apple",
    element,
    value: "Apricot",
  });
  await expect
    .poll(() => store.getState().renderedItems[0]?.value)
    .toBe("Apricot");

  unrender();
  store.renderItem({ id: "apricot", element, value: "Apricot" });
  await expect.poll(() => store.getState().activeId).toBe("apricot");
  expect(store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/issues/9056
test("resets the active value when an item with the same value becomes active without a move", async () => {
  const store = createComboboxStore();
  const stop = init(store);
  store.registerItem({ id: "recent-apple", value: "Apple" });
  store.registerItem({ id: "apple", value: "Apple" });
  store.move("recent-apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");
  store.setActiveId("apple");
  expect(store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5042341426
test.each(["Apricot", undefined])(
  "resets the active value when the value of the active item changes to %s",
  async (value) => {
    const element = document.createElement("div");
    const store = createComboboxStore();
    const stop = init(store);
    const unrender = store.renderItem({ id: "apple", element, value: "Apple" });
    await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
    store.move("apple");
    await expect.poll(() => store.getState().activeValue).toBe("Apple");

    unrender();
    store.renderItem({ id: "apple", element, value });
    await expect.poll(() => store.getState().activeValue).toBeUndefined();
    stop();
  },
);

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044253134
test("resets the active value when a registration changes the value of the rendered active item", async () => {
  const store = createComboboxStore();
  const stop = init(store);
  const element = document.createElement("div");
  store.renderItem({ id: "apple", element, value: "Apple" });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  store.registerItem({ id: "apple", value: "Apricot" });
  await expect.poll(() => store.getState().activeValue).toBeUndefined();
  expect(store.getState().activeId).toBe("apple");
  stop();
});

test("keeps the active value when a virtualized item without a value unmounts", async () => {
  const store = createComboboxStore({ defaultItems: [{ id: "apple" }] });
  const stop = init(store);
  const unrender = store.renderItem({
    id: "apple",
    element: document.createElement("div"),
    value: "Apple",
  });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  unrender();
  await expect.poll(() => store.getState().renderedItems).toHaveLength(0);
  expect(store.getState().activeValue).toBe("Apple");
  stop();
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5042341426
test("resets the active value when the value of the active item changes after its ID", async () => {
  const element = document.createElement("div");
  const store = createComboboxStore();
  const stop = init(store);
  const apple = { element, value: "Apple" };
  let unrender = store.renderItem({ ...apple, id: "local-apple" });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("local-apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  unrender();
  element.id = "apple";
  unrender = store.renderItem({ ...apple, id: "apple" });
  await expect.poll(() => store.getState().renderedItems[0]?.id).toBe("apple");
  expect(store.getState().activeValue).toBe("Apple");

  unrender();
  store.renderItem({ id: "apple", element, value: "Apricot" });
  await expect.poll(() => store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5042350779
test("resets the active value when another item with the same value replaces the active item", async () => {
  const store = createComboboxStore();
  const stop = init(store);
  const unrender = store.renderItem({
    id: "recent-apple",
    element: document.createElement("div"),
    value: "Apple",
  });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("recent-apple");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");

  unrender();
  store.renderItem({
    id: "apple",
    element: document.createElement("div"),
    value: "Apple",
  });
  await expect.poll(() => store.getState().renderedItems[0]?.id).toBe("apple");
  store.setActiveId("apple");
  expect(store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/pull/9061
test("resets the active value when another item gets the previous ID and becomes active", async () => {
  const element = document.createElement("div");
  const store = createComboboxStore();
  const stop = init(store);
  const unrender = store.renderItem({ id: "new", element, value: "Apple" });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("new");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");
  unrender();
  element.id = "apple";
  store.renderItem({ id: "apple", element, value: "Apple" });
  await expect.poll(() => store.getState().activeId).toBe("apple");
  store.renderItem({
    id: "new",
    element: document.createElement("div"),
    value: "Banana",
  });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(2);
  expect(store.getState().activeValue).toBe("Apple");
  store.setActiveId("new");
  expect(store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044181048
test.each(["registered", "unregistered"])(
  "resets the active value when another item had the previous ID of an item that was %s when it stopped being active",
  async (status) => {
    const store = createComboboxStore();
    const stop = init(store);
    const apricot = {
      element: document.createElement("div"),
      value: "Apricot",
    };
    let removeApricot = store.renderItem({ ...apricot, id: "new" });
    await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
    store.move("new");
    removeApricot();
    removeApricot = store.renderItem({ ...apricot, id: "apricot" });
    await expect.poll(() => store.getState().activeId).toBe("apricot");

    if (status === "unregistered") {
      removeApricot();
      await expect.poll(() => store.getState().renderedItems).toHaveLength(0);
    }
    const removeApple = store.renderItem({
      id: "new",
      element: document.createElement("div"),
      value: "Apple",
    });
    store.move("new");
    if (status === "unregistered") {
      store.renderItem({ ...apricot, id: "apricot" });
    }
    await expect.poll(() => store.getState().renderedItems).toHaveLength(2);
    await expect.poll(() => store.getState().activeValue).toBe("Apple");

    removeApple();
    await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
    store.setActiveId("apricot");
    expect(store.getState().activeValue).toBeUndefined();
    stop();
  },
);

// The connected store follows the item first, and then it stops.
// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044181048
test("resets the active value when another item had the previous ID and a connected store stopped", async () => {
  const store = createComboboxStore();
  const stop = init(store);
  const stopConnected = init(createCompositeStore({ store }));
  const apricot = { element: document.createElement("div"), value: "Apricot" };
  const removeApricot = store.renderItem({ ...apricot, id: "new" });
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.move("new");
  removeApricot();
  store.renderItem({ ...apricot, id: "apricot" });
  await expect.poll(() => store.getState().activeId).toBe("apricot");
  stopConnected();

  const removeApple = store.renderItem({
    id: "new",
    element: document.createElement("div"),
    value: "Apple",
  });
  store.move("new");
  await expect.poll(() => store.getState().activeValue).toBe("Apple");
  removeApple();
  await expect.poll(() => store.getState().renderedItems).toHaveLength(1);
  store.setActiveId("apricot");
  expect(store.getState().activeValue).toBeUndefined();
  stop();
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5042340714
test.each(["store", "app", "controlled prop"])(
  "resolves a selected item that registers after the %s updates the ID of the active item",
  async (updater) => {
    const element = document.createElement("div");
    const store = createComboboxStore({
      defaultActiveId: "local-apple",
      defaultSelectedValue: "Banana",
    });
    const stop = init(store);
    const unrender = store.renderItem({
      id: "local-apple",
      element,
      value: "Apple",
    });
    store.setSelectElement(document.createElement("button"));
    store.show();
    store.setState("mounted", true);
    await expect.poll(() => store.getState().renderedItems).toHaveLength(1);

    element.id = "apple";
    // React applies the props of the provider before items register again.
    if (updater === "app") {
      store.setActiveId("apple");
    }
    unrender();
    store.renderItem({ id: "apple", element, value: "Apple" });
    await expect
      .poll(() => store.getState().renderedItems[0]?.id)
      .toBe("apple");
    expect(store.getState().activeId).toBe("apple");
    // The prop has the previous ID until the app updates it.
    if (updater === "controlled prop") {
      store.setActiveId("local-apple");
      store.setActiveId("apple");
    }

    store.registerItem({ id: "banana", value: "Banana" });
    await expect.poll(() => store.getState().activeId).toBe("banana");
    stop();
  },
);
