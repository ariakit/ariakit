import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { createTagStore } from "./tag-store.ts";

test("controlled drafts and values can decline changes without echoing external updates", () => {
  const [value, setValue] = createSignal("draft");
  const [values, setValues] = createSignal(["one"]);
  const onValue = vi.fn();
  const onValues = vi.fn();

  const store = createRoot((dispose) => {
    onTestFinished(dispose);

    return createTagStore({
      get value() {
        return value();
      },
      get values() {
        return values();
      },
      setValue: onValue,
      setValues: onValues,
    });
  });

  flush();
  store.setValue("rejected");
  store.addValue("two");
  flush();
  expect(store.getState()).toMatchObject({ value: "draft", values: ["one"] });
  setValue("next");
  setValues(["three"]);
  flush();
  expect(store.getState()).toMatchObject({ value: "next", values: ["three"] });
  expect(onValue.mock.calls).toEqual([["rejected"]]);
  expect(onValues.mock.calls).toEqual([[["one", "two"]]]);
});
