import { createRoot, createSignal, flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { createCollectionStore } from "./collection-store.ts";

test("controlled items can decline a registration without echoing prop changes", async () => {
  const [items, setItems] = createSignal([{ id: "initial", text: "Initial" }]);
  const requests: string[][] = [];
  const store = createRoot((dispose) => {
    onTestFinished(dispose);

    return createCollectionStore({
      get items() {
        return items();
      },
      setItems(next) {
        requests.push(next.map((item) => item.id));
      },
    });
  });

  flush();
  onTestFinished(store.registerItem({ id: "extra", text: "Extra" }));
  await expect.poll(() => requests).toEqual([["initial", "extra"]]);
  flush();
  expect(store.getState().items).toEqual(items());
  setItems([{ id: "new", text: "New" }]);
  flush();
  expect(store.item("new")?.text).toBe("New");
  expect(store.item("initial")).toBeNull();
  expect(requests).toHaveLength(1);
});

test("relinking a collection moves only its own registrations", () => {
  const [other, setOther] = createSignal(false);
  const { first, second, child } = createRoot((dispose) => {
    onTestFinished(dispose);
    const first = createCollectionStore();
    const second = createCollectionStore();

    const child = createCollectionStore({
      get store() {
        return other() ? second : first;
      },
    });

    return { first, second, child };
  });

  flush();
  onTestFinished(first.registerItem({ id: "sibling" }));
  onTestFinished(second.registerItem({ id: "other" }));

  const unregister = child.registerItem({ id: "local" });
  expect(first.item("local")).toBeTruthy();
  expect(child.item("sibling")).toBeTruthy();
  setOther(true);
  flush();
  expect(first.item("local")).toBeNull();
  expect(first.item("sibling")).toBeTruthy();
  expect(child.item("sibling")).toBeNull();
  expect(child.item("other")).toBeTruthy();
  expect(second.item("local")).toBeTruthy();
  unregister();
  expect(second.item("local")).toBeNull();
});
