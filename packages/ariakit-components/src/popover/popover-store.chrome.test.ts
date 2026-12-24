import { createStore, init } from "@ariakit/store";
import { expect, test, vi } from "vitest";
import { createPopoverStore } from "./popover-store.ts";

test("syncs the disclosure element with the anchor element", () => {
  const store = createPopoverStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");
  const anchor = document.createElement("div");

  store.setDisclosureElement(disclosure);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setAnchorElement(anchor);
  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(anchor);

  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(nextDisclosure);

  store.setDisclosureElement(null);
  expect(store.getState().anchorElement).toBeNull();
  stop();
});

test("preserves an anchor registered before the disclosure", () => {
  const store = createPopoverStore();
  const stop = init(store);
  const anchor = document.createElement("div");
  const disclosure = document.createElement("button");

  store.setAnchorElement(anchor);
  store.setDisclosureElement(disclosure);
  expect(store.getState().anchorElement).toBe(anchor);

  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(disclosure);
  stop();
});

test("preserves an anchor that later becomes the disclosure", () => {
  const store = createPopoverStore();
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
  const store = createPopoverStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");
  const anchor = document.createElement("div");

  store.setDisclosureElement(disclosure);
  store.setAnchorElement(anchor);
  store.setDisclosureElement(nextDisclosure);
  store.setAnchorElement(disclosure);

  expect(store.getState().anchorElement).toBe(disclosure);
  stop();
});

test("updates the disclosure fallback when reinitialized", () => {
  const store = createPopoverStore();
  const firstDisclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");
  const stop = init(store);

  store.setDisclosureElement(firstDisclosure);
  expect(store.getState().anchorElement).toBe(firstDisclosure);
  stop();

  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(firstDisclosure);

  const nextStop = init(store);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  nextStop();
});

test("updates an inherited disclosure fallback", () => {
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");
  const source = createStore({
    anchorElement: disclosure,
    disclosureElement: disclosure,
  });
  const store = createPopoverStore({ store: source });
  const stop = init(store);

  store.setDisclosureElement(nextDisclosure);

  expect(store.getState().anchorElement).toBe(nextDisclosure);
  stop();
});

// https://github.com/ariakit/ariakit/issues/8906
test("preserves an explicit anchor matching the current fallback", () => {
  const store = createPopoverStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  store.setDisclosureElement(disclosure);
  store.setAnchorElement(disclosure);
  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setDisclosureElement(null);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setDisclosureElement(nextDisclosure);
  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(nextDisclosure);

  store.setDisclosureElement(disclosure);
  expect(store.getState().anchorElement).toBe(disclosure);
  stop();
});

// https://github.com/ariakit/ariakit/issues/8906
test("preserves an explicit anchor set with a function", () => {
  const store = createPopoverStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  store.setDisclosureElement(disclosure);
  store.setAnchorElement((anchor) => anchor);
  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setAnchorElement(() => null);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  stop();
});

// https://github.com/ariakit/ariakit/issues/8906
test("follows the fallback after setState clears an explicit anchor", () => {
  const store = createPopoverStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  store.setDisclosureElement(disclosure);
  store.setAnchorElement(disclosure);
  store.setState("anchorElement", null);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  stop();
});

// https://github.com/ariakit/ariakit/issues/8906
test("preserves an explicit anchor when reinitialized", () => {
  const store = createPopoverStore();
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");
  const stop = init(store);

  store.setDisclosureElement(disclosure);
  store.setAnchorElement(disclosure);
  stop();
  store.setDisclosureElement(nextDisclosure);

  const nextStop = init(store);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  nextStop();
});

// https://github.com/ariakit/ariakit/issues/8906
test.each([
  ["child", "parent"],
  ["parent", "child"],
] as const)(
  "preserves an explicit anchor set on a linked %s store",
  (owner, other) => {
    const parent = createPopoverStore();
    const child = createPopoverStore({ store: parent });
    const stores = { parent, child };
    const stop = init(child);
    const disclosure = document.createElement("button");
    const nextDisclosure = document.createElement("button");

    stores[other].setDisclosureElement(disclosure);
    stores[owner].setAnchorElement(disclosure);
    stores[other].setDisclosureElement(nextDisclosure);
    expect(parent.getState().anchorElement).toBe(disclosure);
    expect(child.getState().anchorElement).toBe(disclosure);

    stores[other].setAnchorElement(null);
    expect(parent.getState().anchorElement).toBe(nextDisclosure);
    expect(child.getState().anchorElement).toBe(nextDisclosure);

    stores[owner].setDisclosureElement(disclosure);
    expect(parent.getState().anchorElement).toBe(disclosure);
    expect(child.getState().anchorElement).toBe(disclosure);
    stop();
  },
);

// https://github.com/ariakit/ariakit/issues/8906
test("preserves an explicit anchor when a linked store is created later", () => {
  const parent = createPopoverStore();
  const stop = init(parent);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  parent.setDisclosureElement(disclosure);
  parent.setAnchorElement(disclosure);
  const child = createPopoverStore({ store: parent });
  const stopChild = init(child);
  child.setDisclosureElement(nextDisclosure);

  expect(parent.getState().anchorElement).toBe(disclosure);
  expect(child.getState().anchorElement).toBe(disclosure);
  stopChild();
  stop();
});

// Refs set elements before the effects that initialize linked stores.
// https://github.com/ariakit/ariakit/issues/8906
test.each(["child", "parent"] as const)(
  "preserves an explicit anchor set on the %s before linked stores initialize",
  (owner) => {
    const parent = createPopoverStore();
    const child = createPopoverStore({ store: parent });
    const stores = { parent, child };
    const anchor = document.createElement("div");
    const disclosure = document.createElement("button");
    const nextDisclosure = document.createElement("button");

    child.setDisclosureElement(disclosure);
    stores[owner].setAnchorElement(anchor);
    const stopChild = init(child);
    const stopParent = init(parent);
    expect(parent.getState().anchorElement).toBe(anchor);
    expect(child.getState().anchorElement).toBe(anchor);

    child.setDisclosureElement(nextDisclosure);
    expect(parent.getState().anchorElement).toBe(anchor);
    expect(child.getState().anchorElement).toBe(anchor);

    stores[owner].setAnchorElement(null);
    expect(parent.getState().anchorElement).toBe(nextDisclosure);
    expect(child.getState().anchorElement).toBe(nextDisclosure);
    stopParent();
    stopChild();
  },
);

// A linked store doesn't receive the parent changes until it initializes.
// https://github.com/ariakit/ariakit/issues/8906
test("preserves an explicit anchor set on an outdated linked store", () => {
  const parent = createPopoverStore();
  const stop = init(parent);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  parent.setDisclosureElement(disclosure);
  const child = createPopoverStore({ store: parent });
  parent.setDisclosureElement(nextDisclosure);
  child.setAnchorElement(disclosure);
  expect(parent.getState().anchorElement).toBe(disclosure);

  child.setAnchorElement(null);
  expect(parent.getState().anchorElement).toBe(nextDisclosure);

  parent.setDisclosureElement(disclosure);
  child.setAnchorElement((anchor) => anchor);
  parent.setDisclosureElement(nextDisclosure);
  const stopChild = init(child);
  expect(parent.getState().anchorElement).toBe(disclosure);
  expect(child.getState().anchorElement).toBe(disclosure);
  stopChild();
  stop();
});

// https://github.com/ariakit/ariakit/issues/8906
test.each(["disclosure", "other"] as const)(
  "follows the fallback after an outdated linked store clears the %s anchor",
  (anchor) => {
    const parent = createPopoverStore();
    const child = createPopoverStore({ store: parent });
    const stop = init(parent);
    const disclosure = document.createElement("button");
    const nextDisclosure = document.createElement("button");
    const other = document.createElement("div");

    parent.setDisclosureElement(disclosure);
    parent.setAnchorElement(anchor === "other" ? other : disclosure);
    parent.setDisclosureElement(nextDisclosure);
    child.setAnchorElement(null);
    expect(parent.getState().anchorElement).toBe(nextDisclosure);

    parent.setDisclosureElement(disclosure);
    expect(parent.getState().anchorElement).toBe(disclosure);
    stop();
  },
);

// https://github.com/ariakit/ariakit/issues/8906
test("follows the fallback after setState clears a stopped store", () => {
  const store = createPopoverStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  store.setDisclosureElement(disclosure);
  store.setAnchorElement(disclosure);
  stop();
  store.setState("anchorElement", null);

  const nextStop = init(store);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  nextStop();
});

// https://github.com/ariakit/ariakit/issues/8906
test("follows the fallback after setState rewrites it on a stopped store", () => {
  const store = createPopoverStore();
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  store.setDisclosureElement(disclosure);
  store.setAnchorElement(disclosure);
  stop();
  store.setState("anchorElement", null);
  store.setState("anchorElement", disclosure);

  const nextStop = init(store);
  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  nextStop();
});

// https://github.com/ariakit/ariakit/issues/8906
test("does not share an explicit anchor through the popover option", () => {
  const popover = createPopoverStore();
  const store = createPopoverStore({ popover });
  const stop = init(store);
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");

  popover.setAnchorElement(disclosure);
  store.setDisclosureElement(disclosure);
  store.setDisclosureElement(nextDisclosure);

  expect(popover.getState().anchorElement).toBe(disclosure);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  stop();
});

// https://github.com/ariakit/ariakit/issues/7621
test("a hide request on a store linked through the popover option runs the handler", () => {
  const popover = createPopoverStore({ defaultOpen: true });
  const store = createPopoverStore({ popover });
  const stop = init(store);
  const handler = vi.fn();
  const unregister = store.unstable_onHideRequest(handler);

  popover.hide();
  expect(handler).toHaveBeenCalledTimes(1);
  expect(popover.getState().open).toBe(true);
  expect(store.getState().open).toBe(true);

  unregister();
  stop();
});
