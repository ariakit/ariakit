import { useStoreState } from "@ariakit/solid-store";
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { Role } from "../role/role.tsx";
import { useCollectionContext } from "./collection-context.tsx";
import { CollectionItem, useCollectionItem } from "./collection-item.tsx";
import { CollectionProvider } from "./collection-provider.tsx";
import { createCollectionStore } from "./collection-store.ts";
import type { CollectionStore } from "./collection-store.ts";
import { Collection } from "./collection.tsx";

function mount(content: () => JSX.Element) {
  const root = document.body.appendChild(document.createElement("div"));
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  return root;
}

test("a live registration follows its ID, data, element, and store", async () => {
  const [id, setId] = createSignal("pear");
  const [label, setLabel] = createSignal("Pear");
  const [enabled, setEnabled] = createSignal(true);
  const [second, setSecond] = createSignal(false);
  const [alternate, setAlternate] = createSignal(false);
  let first!: CollectionStore;
  let next!: CollectionStore;
  const root = mount(() => {
    first = createCollectionStore();
    next = createCollectionStore();
    return (
      <CollectionItem<"section">
        id={id()}
        store={second() ? next : first}
        shouldRegisterItem={enabled()}
        getItem={(item) => ({ ...item, label: label() })}
        render={alternate() ? (props) => <section {...props} /> : undefined}
      />
    );
  });
  const original = root.firstElementChild!;
  await expect
    .poll(() => first.item("pear"))
    .toMatchObject({ label: "Pear", element: original });
  setLabel("Conference");
  flush();
  expect(first.item("pear")).toMatchObject({ label: "Conference" });
  setId("fruit");
  flush();
  expect(first.item("pear")).toBeNull();
  expect(first.item("fruit")?.element).toBe(original);
  setSecond(true);
  flush();
  expect(first.item("fruit")).toBeNull();
  expect(next.item("fruit")?.element).toBe(original);
  setAlternate(true);
  flush();
  expect(root.firstElementChild?.localName).toBe("section");
  expect(next.item("fruit")?.element).toBe(root.firstElementChild);
  setEnabled(false);
  flush();
  expect(next.item("fruit")).toBeNull();
  setEnabled(true);
  flush();
  expect(next.item("fruit")?.element).toBe(root.firstElementChild);
});

test("a rendered scope releases its item even if the hook outlives it", async () => {
  let store!: CollectionStore;
  const [visible, setVisible] = createSignal(true);
  const root = mount(() => {
    store = createCollectionStore();
    const props = useCollectionItem({ store });
    return <>{visible() && <Role {...props} />}</>;
  });
  await expect.poll(() => store.getState().items.length).toBe(1);
  const id = store.getState().items[0]!.id;
  expect(id).toBeTruthy();
  expect(store.item(id)?.element).toBe(root.firstElementChild);
  setVisible(false);
  flush();
  expect(store.item(id)).toBeNull();
  setVisible(true);
  flush();
  expect(store.item(id)?.element).toBe(root.firstElementChild);
});

test("a nested collection starts a new scope, even without a store", async () => {
  let outer!: CollectionStore;
  let inner!: CollectionStore;
  function Capture() {
    inner = useCollectionContext()!;
    return (
      <Collection>
        <CollectionItem id="inner" />
      </Collection>
    );
  }
  mount(() => {
    outer = createCollectionStore();
    return (
      <Collection store={outer}>
        <CollectionItem id="outer" />
        <Collection>
          <CollectionItem id="none" />
        </Collection>
        <CollectionProvider>
          <Capture />
        </CollectionProvider>
      </Collection>
    );
  });
  await expect
    .poll(() => outer.getState().items.map((item) => item.id))
    .toEqual(["outer"]);
  expect(inner.getState().items.map((item) => item.id)).toEqual(["inner"]);
});

test("the outer composed item takes precedence and both registrations clean up", async () => {
  let store!: CollectionStore;
  const [visible, setVisible] = createSignal(true);
  mount(() => {
    store = createCollectionStore();
    return (
      <Collection store={store}>
        {visible() && (
          <CollectionItem
            id="shared"
            getItem={(item) => ({ ...item, source: "outer" })}
            render={(props) => (
              <CollectionItem
                {...props}
                getItem={(item) => ({ ...item, source: "inner", extra: true })}
              />
            )}
          />
        )}
      </Collection>
    );
  });
  await expect
    .poll(() => store.item("shared"))
    .toMatchObject({ source: "outer", extra: true });
  setVisible(false);
  flush();
  await expect.poll(() => store.getState().items).toEqual([]);
  expect(store.item("shared")).toBeNull();
});

test("a controlled list can reject a change and replace its lookup without echoing it", async () => {
  const [items, setItems] = createSignal([{ id: "initial", text: "Initial" }]);
  const request = vi.fn();
  let store!: CollectionStore<{ id: string; text: string }>;
  mount(() => {
    store = createCollectionStore({
      get items() {
        return items();
      },
      setItems: request,
    });
    return <CollectionItem id="extra" store={store} />;
  });
  await expect.poll(() => request.mock.calls.length).toBe(1);
  flush();
  expect(store.getState().items).toEqual(items());
  setItems([{ id: "new", text: "New" }]);
  flush();
  expect(store.item("new")?.text).toBe("New");
  expect(store.item("initial")).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

test("relinking moves local registrations and leaves sibling items behind", async () => {
  let first!: CollectionStore;
  let second!: CollectionStore;
  let child!: CollectionStore;
  const [other, setOther] = createSignal(false);
  const [visible, setVisible] = createSignal(true);
  let unregister!: () => void;
  const root = mount(() => {
    first = createCollectionStore();
    second = createCollectionStore();
    child = createCollectionStore({
      get store() {
        return other() ? second : first;
      },
    });
    const ids = useStoreState(child, "items");
    unregister = child.registerItem({ id: "local" });
    return (
      <>
        <output>
          {ids()
            .map((item) => item.id)
            .sort()
            .join(",")}
        </output>
        <CollectionItem store={first} id="sibling" />
        <CollectionItem store={second} id="other" />
        {visible() && <CollectionItem id="row" store={child} />}
      </>
    );
  });
  await expect.poll(() => root.textContent).toBe("local,row,sibling");
  const row = root.querySelector("#row");
  setOther(true);
  flush();
  await expect.poll(() => root.textContent).toBe("local,other,row");
  expect(first.item("row")).toBeNull();
  expect(first.item("local")).toBeNull();
  expect(first.item("sibling")).toBeTruthy();
  expect(second.item("row")?.element).toBe(row);
  expect(child.item("other")).toBe(second.item("other"));
  unregister();
  setVisible(false);
  flush();
  await expect.poll(() => root.textContent).toBe("other");
  expect(second.item("row")).toBeNull();
  expect(second.item("local")).toBeNull();
});

test("changing a provider's parent keeps the current item and its input state", async () => {
  let first!: CollectionStore;
  let second!: CollectionStore;
  const [other, setOther] = createSignal(false);
  const root = mount(() => {
    first = createCollectionStore();
    second = createCollectionStore();
    return (
      <CollectionProvider store={other() ? second : first}>
        <CollectionItem id="editing">
          <input />
        </CollectionItem>
      </CollectionProvider>
    );
  });
  const input = root.querySelector("input")!;
  input.value = "Draft";
  await expect
    .poll(() => first.item("editing")?.element)
    .toBe(input.parentElement);
  setOther(true);
  flush();
  await expect
    .poll(() => second.item("editing")?.element)
    .toBe(input.parentElement);
  expect(first.item("editing")).toBeNull();
  expect(root.querySelector("input")).toBe(input);
  expect(input.value).toBe("Draft");
});
