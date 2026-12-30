import { render } from "@solidjs/web";
import { createSignal, flush, onCleanup } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { createStoreContext } from "./store-context.tsx";

type Store = { id: string };

test("a scoped widget shadows all inherited stores and disposes the previous scope", () => {
  const base = createStoreContext<Store>();
  const derived = createStoreContext<Store>(
    [base.ContextProvider],
    [base.ScopedContextProvider],
  );
  const outer = { id: "outer" };
  const [store, setStore] = createSignal<Store | undefined>({ id: "first" });
  const disposed: string[] = [];
  function Item() {
    const current = derived.useContext();
    expect(base.useContext()).toBe(current);
    expect(base.useScopedContext(true)).toBe(current);
    expect(base.useProviderContext()).toBeUndefined();
    expect(derived.useProviderContext()).toBeUndefined();
    const id = current?.id ?? "none";
    onCleanup(() => disposed.push(id));
    return <span>{id}</span>;
  }
  const container = document.createElement("div");
  const dispose = render(
    () => (
      <base.ContextProvider value={outer}>
        <derived.ScopedContextProvider value={store()}>
          <Item />
        </derived.ScopedContextProvider>
      </base.ContextProvider>
    ),
    container,
  );
  onTestFinished(dispose);
  flush();
  expect(container.textContent).toBe("first");
  setStore(undefined);
  flush();
  expect(container.textContent).toBe("none");
  setStore({ id: "second" });
  flush();
  expect(container.textContent).toBe("second");
  expect(disposed).toEqual(["first", "none"]);
});

test("a nested provider leaves the parent widget available to its items", () => {
  const context = createStoreContext<Store>();
  const parent = { id: "parent" };
  const child = { id: "child" };
  function Item() {
    expect(context.useContext()).toBe(child);
    expect(context.useProviderContext()).toBe(child);
    expect(context.useScopedContext()).toBe(parent);
    return <span>item</span>;
  }
  const container = document.createElement("div");
  const dispose = render(
    () => (
      <context.ScopedContextProvider value={parent}>
        <context.ContextProvider value={child}>
          <Item />
        </context.ContextProvider>
      </context.ScopedContextProvider>
    ),
    container,
  );
  onTestFinished(dispose);
  flush();
  expect(container.textContent).toBe("item");
});
