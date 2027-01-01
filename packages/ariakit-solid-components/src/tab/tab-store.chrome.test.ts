import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { createTabStore } from "./tab-store.ts";

test("controlled selection can be declined without echoing external updates", () => {
  const [id, setId] = createSignal("first");
  const [automatic, setAutomatic] = createSignal(false);
  const request = vi.fn();

  const tab = createRoot((dispose) => {
    onTestFinished(dispose);

    return createTabStore({
      get selectedId() {
        return id();
      },
      get selectOnMove() {
        return automatic();
      },
      setSelectedId: request,
    });
  });

  flush();
  tab.setSelectedId("second");
  flush();
  expect(tab.getState().selectedId).toBe("first");
  setId("third");
  setAutomatic(true);
  flush();
  expect(tab.getState()).toMatchObject({
    selectedId: "third",
    selectOnMove: true,
  });
  expect(request.mock.calls).toEqual([["second"]]);
});
