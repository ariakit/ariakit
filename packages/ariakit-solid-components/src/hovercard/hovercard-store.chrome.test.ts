import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { createHovercardStore, useHovercardStore } from "./hovercard-store.ts";

test("controlled timeout, placement and visibility follow a new parent store", () => {
  const [second, setSecond] = createSignal(false);
  const [timeout, setTimeoutProp] = createSignal(80);
  const changes: boolean[] = [];

  const { first, next, store } = createRoot((dispose) => {
    onTestFinished(dispose);
    const first = createHovercardStore({ showTimeout: 10 });
    const next = createHovercardStore({ showTimeout: 30, placement: "right" });

    const store = useHovercardStore({
      get store() {
        return second() ? next : first;
      },
      get timeout() {
        return timeout();
      },
      setOpen(open) {
        changes.push(open);
      },
    });

    return { first, next, store };
  });

  flush();
  expect(store.getState().showTimeout).toBe(10);
  setSecond(true);
  setTimeoutProp(100);
  flush();
  expect(store.getState()).toMatchObject({
    placement: "right",
    showTimeout: 30,
    timeout: 100,
  });
  store.show();
  flush();
  expect(changes).toEqual([true]);
  expect(first.getState().open).toBe(false);
  expect(next.getState().open).toBe(true);
});
