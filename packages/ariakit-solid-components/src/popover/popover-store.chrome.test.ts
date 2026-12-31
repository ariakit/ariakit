import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { createPopoverStore, usePopoverStore } from "./popover-store.ts";

test("placement stays controlled and the disclosure is a fallback anchor", () => {
  const [placement, setPlacement] = createSignal<"right" | "top">("right");
  const store = createRoot((dispose) => {
    onTestFinished(dispose);

    return usePopoverStore({
      get placement() {
        return placement();
      },
    });
  });

  flush();
  const trigger = document.createElement("button");
  const next = document.createElement("button");
  store.setDisclosureElement(trigger);
  expect(store.getState().anchorElement).toBe(trigger);
  store.setAnchorElement(trigger);
  store.setDisclosureElement(next);
  expect(store.getState().anchorElement).toBe(trigger);
  store.setAnchorElement(null);
  expect(store.getState().anchorElement).toBe(next);
  store.setState("placement", "left");
  flush();
  expect(store.getState().placement).toBe("right");
  setPlacement("top");
  flush();
  expect(store.getState().placement).toBe("top");
});

test("switching the popover link moves hide requests but keeps local elements", () => {
  const [second, setSecond] = createSignal(false);
  const { first, next, store } = createRoot((dispose) => {
    onTestFinished(dispose);
    const first = createPopoverStore({ defaultOpen: true });
    const next = createPopoverStore();

    const store = createPopoverStore({
      get popover() {
        return second() ? next : first;
      },
    });

    return { first, next, store };
  });

  flush();
  const anchor = document.createElement("div");
  store.setAnchorElement(anchor);

  const onHide = vi.fn();
  const remove = store.unstable_onHideRequest(onHide);
  expect(store.getState().open).toBe(true);
  expect(first.getState().anchorElement).toBeNull();
  setSecond(true);
  flush();
  expect(store.getState().open).toBe(false);
  expect(store.getState().anchorElement).toBe(anchor);
  expect(next.getState().anchorElement).toBeNull();
  first.hide();
  expect(onHide).not.toHaveBeenCalled();
  store.show();
  expect(next.getState().open).toBe(true);
  next.hide();
  expect(onHide).toHaveBeenCalledTimes(1);
  expect(store.getState().open).toBe(true);
  remove();
  next.hide();
  expect(store.getState().open).toBe(false);
});

test("moving a full store link transfers the registered trigger and content", () => {
  const [second, setSecond] = createSignal(false);
  const { first, next, store } = createRoot((dispose) => {
    onTestFinished(dispose);
    const first = createPopoverStore();
    const next = createPopoverStore();

    const store = createPopoverStore({
      get store() {
        return second() ? next : first;
      },
    });

    return { first, next, store };
  });

  flush();
  const trigger = document.createElement("button");
  const panel = document.createElement("div");
  store.setDisclosureElement(trigger);

  // Dialog's underlying linked disclosure writes this through setState.
  store.setState("contentElement", panel);
  expect(first.getState().anchorElement).toBe(trigger);
  expect(first.getState().contentElement).toBe(panel);
  setSecond(true);
  flush();
  expect(first.getState().anchorElement).toBeNull();
  expect(first.getState().contentElement).toBeNull();
  expect(next.getState().anchorElement).toBe(trigger);
  expect(next.getState().contentElement).toBe(panel);
  next.show();
  expect(store.getState().open).toBe(true);
  expect(first.getState().open).toBe(false);
});
