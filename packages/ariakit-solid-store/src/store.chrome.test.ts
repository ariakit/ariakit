import {
  createStore as createCoreStore,
  setup,
  subscribe,
} from "@ariakit/store";
import {
  createEffect,
  createRoot,
  createSignal,
  flush,
  onCleanup,
} from "solid-js";
import { expect, expectTypeOf, test, vi } from "vitest";
import { createStore, createStoreProps, useStoreState } from "./index.ts";

test("initializes a core store once and releases it with its last owner", () => {
  const store = createCoreStore({ count: 0 });
  const cleanup = vi.fn();
  const start = vi.fn(() => cleanup);
  setup(store, start);

  const factory = () => store;

  const mount = () =>
    createRoot((dispose) => {
      expect(createStore(factory, {})).toBe(store);
      return dispose;
    });

  const first = mount();
  const second = mount();
  expect(start).toHaveBeenCalledTimes(1);
  first();
  expect(cleanup).not.toHaveBeenCalled();
  second();
  expect(cleanup).toHaveBeenCalledTimes(1);
});

test("batches writes and only notifies readers whose selection changed", () => {
  const store = createCoreStore({ count: 1, name: "a" });
  const whole = vi.fn();
  const key = vi.fn();
  const even = vi.fn();
  const select = vi.fn((state: { count: number }) => state.count % 2 === 0);

  const dispose = createRoot((dispose) => {
    createEffect(useStoreState(store), whole);
    createEffect(useStoreState(store, "count"), key);
    createEffect(useStoreState(store, ["count"], select), even);
    return dispose;
  });

  flush();
  store.setState("name", "b");
  flush();
  expect(whole).toHaveBeenCalledTimes(2);
  expect(select).toHaveBeenCalledTimes(1);
  expect(key).toHaveBeenCalledTimes(1);
  store.setState("count", 2);
  store.setState("count", 3);
  flush();
  expect(whole).toHaveBeenCalledTimes(3);
  expect(key).toHaveBeenCalledTimes(2);
  expect(select).toHaveBeenCalledTimes(2);
  expect(even).toHaveBeenCalledTimes(1);
  store.setState("count", 4);
  flush();
  expect(even).toHaveBeenCalledTimes(2);
  dispose();
});

test("follows a nullable source and signals read by the selector", () => {
  const a = createCoreStore({ value: "a" });
  const b = createCoreStore({ value: "b" });
  const select = vi.fn();

  const { dispose, setSource, setSuffix, value, label, state } = createRoot(
    (dispose) => {
      const [source, setSource] = createSignal<typeof a | null | undefined>(a);
      const [suffix, setSuffix] = createSignal("!");
      const value = useStoreState(source, "value");
      const state = useStoreState(source);
      const label = useStoreState(source, (state) => {
        select();
        return (state?.value ?? "empty") + suffix();
      });

      return { dispose, setSource, setSuffix, value, label, state };
    },
  );

  expectTypeOf(value()).toEqualTypeOf<string | undefined>();
  expectTypeOf(state()).toEqualTypeOf<{ value: string } | undefined>();
  expectTypeOf(label()).toEqualTypeOf<string>();
  expect(label()).toBe("a!");
  setSuffix("?");
  flush();
  expect(label()).toBe("a?");
  setSource(b);
  a.setState("value", "stale");
  flush();
  expect(value()).toBe("b");
  expect(state()).toBe(b.getState());
  expect(label()).toBe("b?");
  a.setState("value", "ignored");
  flush();
  expect(select).toHaveBeenCalledTimes(3);
  b.setState("value", "new");
  flush();
  expect(label()).toBe("new?");
  setSource(null);
  flush();
  expect(value()).toBeUndefined();
  expect(state()).toBeUndefined();
  expect(label()).toBe("empty?");
  setSource(a);
  flush();
  expect(label()).toBe("ignored?");
  dispose();
  a.setState("value", "after disposal");
  flush();
  expect(select).toHaveBeenCalledTimes(6);
});

test("reasserts refused changes even when the initial value already matched", () => {
  const store = createCoreStore({ open: false });
  const setOpen = vi.fn();
  const dispose = createRoot((dispose) => {
    createStoreProps(store, { open: false, setOpen }, "open", "setOpen");
    return dispose;
  });
  store.setState("open", true);
  flush();
  expect(store.getState().open).toBe(false);
  expect(setOpen.mock.calls).toEqual([[true]]);
  dispose();
  store.setState("open", true);
  flush();
  expect(store.getState().open).toBe(true);
  expect(setOpen).toHaveBeenCalledTimes(1);
});

test("accepts changes and applies new props without echoing them", () => {
  const store = createCoreStore({ count: 0 });
  const { dispose, count, setCount, onChange } = createRoot((dispose) => {
    const [count, setCount] = createSignal(1);
    const onChange = vi.fn((value: number) => setCount(value));
    createStoreProps(
      store,
      {
        get count() {
          return count();
        },
        onChange,
      },
      "count",
      "onChange",
    );

    return { dispose, count, setCount, onChange };
  });

  expect(store.getState().count).toBe(1);
  store.setState("count", 2);
  store.setState("count", 1);
  flush();
  expect(count()).toBe(1);
  store.setState("count", 3);
  flush();
  expect(count()).toBe(3);
  expect(store.getState().count).toBe(3);
  setCount(4);
  flush();
  expect(store.getState().count).toBe(4);
  expect(onChange.mock.calls).toEqual([[2], [1], [3]]);
  dispose();
});

test("moves the controlled binding and releases it when the source disappears", () => {
  const first = createCoreStore({ open: true });
  const second = createCoreStore({ open: true });
  const setOpen = vi.fn();

  const { dispose, setStore } = createRoot((dispose) => {
    const [store, setStore] = createSignal<typeof first | undefined>(first);
    createStoreProps(store, { open: false, setOpen }, "open", "setOpen");
    return { dispose, setStore };
  });

  expect(first.getState().open).toBe(false);
  setStore(second);
  flush();
  expect(second.getState().open).toBe(false);
  first.setState("open", true);
  flush();
  expect(first.getState().open).toBe(true);
  expect(setOpen).not.toHaveBeenCalled();
  second.setState("open", true);
  flush();
  expect(second.getState().open).toBe(false);
  setStore(undefined);
  flush();
  second.setState("open", true);
  flush();
  expect(second.getState().open).toBe(true);
  expect(setOpen.mock.calls).toEqual([[true]]);
  dispose();
});

test("treats null as controlled and undefined as uncontrolled, with the latest callback", () => {
  const store = createCoreStore<{ value: string | null }>({ value: "start" });
  const first = vi.fn();
  const second = vi.fn();

  const { dispose, setControlled } = createRoot((dispose) => {
    const [controlled, setControlled] = createSignal(true);
    createStoreProps(
      store,
      {
        get value() {
          return controlled() ? null : undefined;
        },
        get onChange() {
          return controlled() ? first : second;
        },
      },
      "value",
      "onChange",
    );

    return { dispose, setControlled };
  });

  expect(store.getState().value).toBeNull();
  store.setState("value", "a");
  flush();
  expect(store.getState().value).toBeNull();
  setControlled(false);
  flush();
  store.setState("value", "b");
  flush();
  expect(store.getState().value).toBe("b");
  setControlled(true);
  flush();
  expect(store.getState().value).toBeNull();
  expect(first.mock.calls).toEqual([["a"]]);
  expect(second.mock.calls).toEqual([["b"]]);
  dispose();
});

test("keeps function values intact and supports non-string keys", () => {
  const id = Symbol("id");
  const initial = vi.fn();
  const next = vi.fn();
  const store = createCoreStore({ [id]: 1, 0: "a", handler: initial });

  const { dispose, handler, number, symbol } = createRoot((dispose) => {
    const handler = useStoreState(store, "handler");
    const symbol = useStoreState(store, id);
    const number = useStoreState(store, 0);
    createStoreProps(store, { handler: next }, "handler");
    return { dispose, handler, number, symbol };
  });

  store.setState(id, 2);
  store.setState(0, "b");
  flush();
  expect(handler()).toBe(next);
  expect(number()).toBe("b");
  expect(symbol()).toBe(2);
  store.setState("handler", () => initial);
  flush();
  expect(handler()).toBe(next);
  dispose();
  expect(initial).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test("an empty key list tracks the source but ignores its updates", () => {
  const first = createCoreStore({ count: 0 });
  const second = createCoreStore({ count: 1 });
  const selector = vi.fn(() => "value");

  const { dispose, result, setStore } = createRoot((dispose) => {
    const [store, setStore] = createSignal(first);
    const result = useStoreState(store, [], selector);
    return { dispose, result, setStore };
  });

  expect(result()).toBe("value");
  first.setState("count", 1);
  flush();
  expect(selector).toHaveBeenCalledTimes(1);
  setStore(second);
  flush();
  expect(selector).toHaveBeenCalledTimes(2);
  dispose();
});

test("detaches store subscriptions on disposal before the next flush", () => {
  const store = createCoreStore({ count: 0 });
  const read = vi.spyOn(store, "getState");
  const dispose = createRoot((dispose) => {
    useStoreState(store, "count");
    createStoreProps(store, { count: 0 }, "count");
    return dispose;
  });

  store.setState("count", 1);
  dispose();
  flush();
  read.mockClear();
  store.setState("count", 2);
  flush();
  expect(read).not.toHaveBeenCalled();
  expect(store.getState().count).toBe(2);
});

test("keeps the original store when reactive props change and batches outside explicit flushes", async () => {
  const { store, dispose, count, setCount, value, even } = createRoot(
    (dispose) => {
      const [count, setCount] = createSignal(0);
      const props = {
        get count() {
          return count();
        },
        setCount,
      };
      const store = createStore(
        (props) => createCoreStore({ count: props.count }),
        props,
      );
      createStoreProps(store, props, "count", "setCount");

      const value = useStoreState(store, "count");
      const even = useStoreState(store, (state) => state.count % 2 === 0);
      return { store, dispose, count, setCount, value, even };
    },
  );

  expectTypeOf(value()).toEqualTypeOf<number>();
  expectTypeOf(even()).toEqualTypeOf<boolean>();
  store.setState("count", 1);
  store.setState("count", 2);
  expect(store.getState().count).toBe(2);
  expect(value()).toBe(0);
  await Promise.resolve();
  expect(count()).toBe(2);
  expect(value()).toBe(2);
  expect(even()).toBe(true);
  setCount(3);
  await Promise.resolve();
  expect(store.getState().count).toBe(3);
  expect(even()).toBe(false);
  dispose();
});

test("a linked key following a controlled prop doesn't notify its setter", () => {
  const store = createCoreStore({ open: false, mounted: false });
  const setMounted = vi.fn();
  const { dispose, setOpen } = createRoot((dispose) => {
    const [open, setOpen] = createSignal(false);
    const props = {
      get open() {
        return open();
      },
      get mounted() {
        return open();
      },
      setMounted,
    };

    onCleanup(
      subscribe(store, ["open"], ({ open }) => store.setState("mounted", open)),
    );

    createStoreProps(store, props, "open");
    createStoreProps(store, props, "mounted", "setMounted");
    return { dispose, setOpen };
  });

  setOpen(true);
  flush();
  expect(store.getState().mounted).toBe(true);
  setOpen(false);
  flush();
  expect(store.getState().mounted).toBe(false);
  expect(setMounted).not.toHaveBeenCalled();
  dispose();
});
