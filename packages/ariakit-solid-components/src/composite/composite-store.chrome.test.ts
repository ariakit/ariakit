import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { createCompositeStore, useCompositeStore } from "./composite-store.ts";

test("controlled active item changes can be declined without echoing prop writes", () => {
  const [active, setActive] = createSignal("first");
  const [include, setInclude] = createSignal(false);
  const requests: (string | null | undefined)[] = [];

  const store = createRoot((dispose) => {
    onTestFinished(dispose);

    return createCompositeStore({
      get activeId() {
        return active();
      },
      get includesBaseElement() {
        return include();
      },
      setActiveId(id) {
        requests.push(id);
      },
    });
  });

  flush();
  expect(store.getState().activeId).toBe("first");
  store.setActiveId("second");
  flush();
  expect(requests).toEqual(["second"]);
  expect(store.getState().activeId).toBe("first");
  setActive("third");
  setInclude(true);
  flush();
  expect(store.getState().activeId).toBe("third");
  expect(store.getState().compositeElementInFocusOrder).toBe(true);
  expect(requests).toHaveLength(1);
});

test("a linked store inherits its source ID and shares moves", () => {
  const { source, linked } = createRoot((dispose) => {
    onTestFinished(dispose);
    const source = createCompositeStore({ id: "grid", defaultActiveId: null });
    return { source, linked: useCompositeStore({ store: source }) };
  });

  flush();
  expect(linked.getState().id).toBe("grid");
  source.move("next");
  expect(linked.getState()).toMatchObject({ activeId: "next", moves: 1 });
  linked.move("last");
  expect(source.getState()).toMatchObject({ activeId: "last", moves: 2 });
});
