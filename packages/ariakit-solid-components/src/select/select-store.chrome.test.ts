import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { createSelectStore } from "./select-store.ts";

test("controlled values reconcile declined requests and follow new props", () => {
  const [value, setValue] = createSignal("A");
  const change = vi.fn();
  const store = createRoot((dispose) => {
    onTestFinished(dispose);

    return createSelectStore({
      get value() {
        return value();
      },
      setValue: change,
    });
  });

  flush();
  store.setValue("B");
  flush();
  expect(store.getState().value).toBe("A");
  setValue("C");
  flush();
  expect(store.getState().value).toBe("C");
  expect(change.mock.calls).toEqual([["B"]]);
});
