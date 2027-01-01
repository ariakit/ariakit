import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { createComboboxStore } from "./combobox-store.ts";

test("controlled input and selection requests can be declined without echoing props", () => {
  const [value, setValue] = createSignal("one");
  const requested = vi.fn();
  const selection = vi.fn();

  const store = createRoot((dispose) => {
    onTestFinished(dispose);

    return createComboboxStore({
      get value() {
        return value();
      },
      setValue: requested,
      selectedValue: "a",
      setSelectedValue: selection,
    });
  });

  flush();
  store.setInputValue("two");
  store.setSelectedValue("b");
  flush();
  expect(store.getState()).toMatchObject({
    value: "one",
    inputValue: "one",
    selectedValue: "a",
  });
  setValue("three");
  flush();
  expect(store.getState().inputValue).toBe("three");
  expect(requested.mock.calls).toEqual([["two"]]);
  expect(selection.mock.calls).toEqual([["b"]]);
});
