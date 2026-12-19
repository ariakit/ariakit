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

// https://github.com/ariakit/ariakit/issues/8906
test("keeps a pinned disclosure when reinitialized without it", () => {
  const store = createPopoverStore();
  const disclosure = document.createElement("button");
  const nextDisclosure = document.createElement("button");
  const stop = init(store);

  store.setDisclosureElement(disclosure);
  store.setAnchorElement(disclosure);
  stop();

  store.setDisclosureElement(null);
  const nextStop = init(store);
  expect(store.getState().anchorElement).toBe(disclosure);

  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBeNull();
  store.setDisclosureElement(nextDisclosure);
  expect(store.getState().anchorElement).toBe(nextDisclosure);
  nextStop();
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps an anchor pinned through a connected popover store", () => {
  const source = createPopoverStore();
  const store = createPopoverStore({ store: source });
  const stop = init(store);
  const first = document.createElement("button");
  const second = document.createElement("button");

  source.setDisclosureElement(first);
  source.setAnchorElement(first);
  source.setDisclosureElement(second);
  expect(store.getState().anchorElement).toBe(first);
  expect(source.getState().anchorElement).toBe(first);

  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(second);
  expect(source.getState().anchorElement).toBe(second);

  store.setAnchorElement((current) => current);
  source.setState("anchorElement", null);
  source.setDisclosureElement(first);
  expect(store.getState().anchorElement).toBe(first);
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
