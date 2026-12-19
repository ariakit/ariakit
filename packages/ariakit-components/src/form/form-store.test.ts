import { init, subscribe } from "@ariakit/store";
import { expect, test } from "vitest";
import type { FormStore, FormStoreCallback } from "./form-store.ts";
import { createFormStore } from "./form-store.ts";

test("gets and sets nested values with array and object paths", () => {
  const store = createFormStore({});

  store.setValue("users.0.name", "Ada");
  store.setValue("records.01.name", "Grace");

  expect(store.getValue("users.0.name")).toBe("Ada");
  expect(store.getValue("records.01.name")).toBe("Grace");
  expect(Array.isArray(store.getValue("users"))).toBe(true);
  expect(Array.isArray(store.getValue("records"))).toBe(false);
  expect(store.getState().values).toEqual({
    users: [{ name: "Ada" }],
    records: { "01": { name: "Grace" } },
  });
});

test("supports numeric array path segments at runtime", () => {
  const store = createFormStore({});

  Reflect.apply(store.setValue, store, [["users", 0, "name"], "Ada"]);

  expect(store.getValue("users.0.name")).toBe("Ada");
  expect(Array.isArray(store.getValue("users"))).toBe(true);
  expect(store.getState().values).toEqual({
    users: [{ name: "Ada" }],
  });
});

test("normalizes runtime array path segments", () => {
  const store = createFormStore({});
  const path = [new String("__proto__"), "polluted"];

  Reflect.apply(store.setValue, store, [path, true]);

  const { values } = store.getState();

  expect(Object.getPrototypeOf(values)).toBe(Object.prototype);
  expect("polluted" in values).toBe(false);
  expect(values).toEqual({});
  expect(Reflect.apply(store.getValue, store, [path])).toBeUndefined();
});

test("uses object paths for non-array index segments", () => {
  const store = createFormStore({});

  store.setValue("users.-1.name", "Ada");
  store.setValue("stats.Infinity.count", 1);
  store.setValue("meta.NaN.value", true);
  store.setValue("items.4294967295.name", "Grace");

  expect(store.getValue("users.-1.name")).toBe("Ada");
  expect(Array.isArray(store.getValue("users"))).toBe(false);
  expect(Array.isArray(store.getValue("items"))).toBe(false);
  expect(store.getState().values).toEqual({
    users: { "-1": { name: "Ada" } },
    stats: { Infinity: { count: 1 } },
    meta: { NaN: { value: true } },
    items: { "4294967295": { name: "Grace" } },
  });
});

test("ignores prototype path segments", () => {
  const store = createFormStore({});

  store.setValue("__proto__.polluted", true);
  store.setValue("user.__proto__.polluted", true);
  store.setValue("constructor.prototype.polluted", true);

  const { values } = store.getState();

  expect(Object.getPrototypeOf(values)).toBe(Object.prototype);
  expect("polluted" in values).toBe(false);
  expect(values).toEqual({});
  expect(store.getValue("__proto__.polluted")).toBeUndefined();
  expect(store.getValue("user.__proto__.polluted")).toBeUndefined();
  expect(store.getValue("constructor.prototype.polluted")).toBeUndefined();
});

test("replaces an existing array container for non-array index segments", () => {
  const store = createFormStore({});

  store.setValue("users.0.name", "Ada");
  store.setValue("users.-1.name", "Grace");

  expect(Array.isArray(store.getValue("users"))).toBe(false);
  expect(store.getState().values).toEqual({
    users: { "0": { name: "Ada" }, "-1": { name: "Grace" } },
  });
});

test("preserves values when ignoring prototype path segments", () => {
  const store = createFormStore({ defaultValues: { user: "Ada" } });

  store.setValue("user.__proto__.polluted", true);

  expect(store.getState().values).toEqual({ user: "Ada" });
});

test("updates nested values with setter functions", () => {
  const store = createFormStore({
    defaultValues: { user: { visits: 1 } },
  });

  store.setValue("user.visits", (visits: number) => visits + 1);

  expect(store.getValue("user.visits")).toBe(2);
});

test("pushes values and preserves array holes when removing values", () => {
  const store = createFormStore({});

  store.pushValue("tags", "one");
  store.pushValue("tags", "two");
  store.removeValue("tags", 0);

  expect(store.getValue("tags")).toEqual([null, "two"]);
});

test("replaces the last item with null when removing it", () => {
  const store = createFormStore({ defaultValues: { tags: ["one", "two"] } });

  store.removeValue("tags", 1);

  expect(store.getValue("tags")).toEqual(["one", null]);
});

// https://github.com/ariakit/ariakit/issues/8903
test.each([2, 5, -1, 0.5, Number.NaN])(
  "ignores index %s outside the array when removing values",
  (index) => {
    const store = createFormStore({ defaultValues: { tags: ["one", "two"] } });
    const { values } = store.getState();

    store.removeValue("tags", index);

    expect(store.getValue("tags")).toEqual(["one", "two"]);
    expect(store.getState().values).toBe(values);
  },
);

test("does not create an array when removing a value from a missing field", () => {
  const store = createFormStore({});

  store.removeValue("tags", 0);

  expect(store.getState().values).toEqual({});
});

test("names coerce to their dot-joined path and ignore other symbols", () => {
  const store = createFormStore({ defaultValues: { user: { name: "" } } });
  const { names } = store;

  // Documented string coercion paths all resolve to the field path. The
  // template literal intentionally coerces the string-like name object.
  // oxlint-disable-next-line restrict-template-expressions
  expect(`${names.user.name}`).toBe("user.name");
  expect(String(names.user.name)).toBe("user.name");
  expect(names.user.name.toString()).toBe("user.name");
  expect(names.user.name.valueOf()).toBe("user.name");

  // Absent symbol keys resolve to `undefined` like a plain object would, so
  // probing one never throws "Cannot convert a Symbol value to a string".
  expect(Reflect.get(names.user.name, Symbol.iterator)).toBe(undefined);
  expect(Object.prototype.toString.call(names.user.name)).toBe(
    "[object Object]",
  );

  // Repeated access returns the same cached proxy.
  expect(names.user).toBe(names.user);
});

test("marks nested values as touched on submit", async () => {
  const store = createFormStore({
    defaultValues: {
      user: { name: "" },
      items: [{ name: "" }, { name: "" }],
    },
  });

  await store.submit();

  expect(store.getState().touched).toEqual({
    user: { name: true },
    items: [{ name: true }, { name: true }],
  });
});

test("ignores prototype keys when marking values as touched", async () => {
  const defaultValues = JSON.parse('{"__proto__":{"polluted":true},"name":""}');
  const store = createFormStore({ defaultValues });

  await store.submit();

  const { touched } = store.getState();

  expect(Object.getPrototypeOf(touched)).toBe(Object.prototype);
  expect("polluted" in touched).toBe(false);
  expect(touched).toEqual({ name: true });
});

test("ignores prototype keys when updating values", () => {
  const defaultValues = JSON.parse('{"__proto__":{"polluted":true},"name":""}');
  const store = createFormStore({ defaultValues });

  store.setValue("name", "Ada");

  const { values } = store.getState();

  expect(Object.getPrototypeOf(values)).toBe(Object.prototype);
  expect("polluted" in values).toBe(false);
  expect(Object.hasOwn(values, "__proto__")).toBe(false);
  expect(values).toEqual({ name: "Ada" });
});

test("ignores prototype error keys when validating messages", () => {
  const defaultErrors = JSON.parse('{"__proto__":{"message":"Invalid"}}');
  const store = createFormStore({ defaultErrors });

  expect(store.getState().valid).toBe(true);
  expect(store.getError("__proto__.message")).toBeUndefined();

  store.setErrors(JSON.parse('{"constructor":{"message":"Invalid"}}'));

  expect(store.getState().valid).toBe(true);
  expect(store.getError("constructor.message")).toBeUndefined();
});

// https://github.com/ariakit/ariakit/issues/8900
test.each(["submit", "blur"])(
  "keeps a rejected submission when the %s check finishes first",
  async (first) => {
    const store = createFormStore({ defaultValues: { email: "invalid" } });
    const pending = Promise.withResolvers<void>();
    const sent: string[] = [];
    let checks = 0;
    store.onValidate(async () => {
      const check = ++checks === 1 ? "submit" : "blur";
      // Only the submit check reports an error so blur can't mask its loss.
      if (check === "submit") {
        store.setError("email", "Missing @");
      }
      if (check !== first) {
        await pending.promise;
      }
    });
    store.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = store.submit();
    expect(store.getError("email")).toBe("Missing @");
    const blur = store.validate();
    await (first === "submit" ? submission : blur);
    pending.resolve();

    const result = await submission;
    expect(await blur).toBe(true);
    expect(sent).toEqual([]);
    expect(result).toBe(false);
    expect(store.getState()).toMatchObject({
      submitFailed: 1,
      submitSucceed: 0,
    });
  },
);

test("a composed form can submit a correction after overlapping checks", async () => {
  const store = createFormStore({ defaultValues: { email: "invalid" } });
  const form = createFormStore({ store });
  const cleanup = init(form);
  const sent: string[] = [];
  form.onValidate(({ values }) => {
    if (!values.email.includes("@")) {
      form.setError("email", "Missing @");
    }
  });
  form.onSubmit(({ values }) => {
    sent.push(values.email);
  });

  const submission = form.submit();
  await form.validate();
  expect(await submission).toBe(false);
  form.setValue("email", "ada@example.com");
  expect(await form.submit()).toBe(true);
  expect(sent).toEqual(["ada@example.com"]);
  cleanup();
});

test("submits a valid value while another validation is pending", async () => {
  const store = createFormStore({
    defaultValues: { email: "ada@example.com" },
  });
  const pending = Promise.withResolvers<void>();
  const sent: string[] = [];
  store.onSubmit(({ values }) => {
    sent.push(values.email);
  });

  store.setError("email", "Previous error");
  const submission = store.submit();
  store.onValidate(() => pending.promise);
  const blur = store.validate();
  expect(await submission).toBe(true);
  expect(sent).toEqual(["ada@example.com"]);
  expect(store.getState()).toMatchObject({ submitFailed: 0, submitSucceed: 1 });
  pending.resolve();
  expect(await blur).toBe(true);
});

const pendingOperations = [
  {
    flag: "validating",
    run: (store: FormStore) => store.validate(),
    listen: (store: FormStore, callback: FormStoreCallback) =>
      store.onValidate(callback),
  },
  {
    flag: "submitting",
    run: (store: FormStore) => store.submit(),
    listen: (store: FormStore, callback: FormStoreCallback) =>
      store.onSubmit(callback),
  },
] as const;

function createPendingStore(operation: (typeof pendingOperations)[number]) {
  const store = createFormStore({ defaultValues: { name: "" } });
  const resolvers: Array<() => void> = [];
  operation.listen(store, () => {
    return new Promise<void>((resolve) => {
      resolvers.push(resolve);
    });
  });
  // Starts an operation and waits until its callback is pending. submit() only
  // calls submit callbacks after its validation settles.
  const start = async (target: FormStore = store) => {
    const count = resolvers.length;
    const promise = operation.run(target);
    await expect.poll(() => resolvers.length).toBe(count + 1);
    const resolve = resolvers[count];
    if (!resolve) {
      throw new Error("Missing pending callback");
    }
    return async () => {
      resolve();
      await promise;
    };
  };
  const isPending = () => store.getState()[operation.flag];
  return { store, start, isPending };
}

// https://github.com/ariakit/ariakit/issues/7893
test.each(pendingOperations)(
  "$flag stays true until the last overlapping operation settles on composed stores",
  async (operation) => {
    const { store, start, isPending } = createPendingStore(operation);
    const composed = createFormStore({ store });
    const cleanup = init(composed);
    const finishOnStore = await start();
    const finishOnComposed = await start(composed);
    await finishOnComposed();
    expect(isPending()).toBe(true);
    expect(composed.getState()[operation.flag]).toBe(true);
    await finishOnStore();
    expect(isPending()).toBe(false);
    expect(composed.getState()[operation.flag]).toBe(false);
    cleanup();
  },
);

// https://github.com/ariakit/ariakit/pull/7976#discussion_r4306974754
test.each(pendingOperations)(
  "$flag settles when a composed store is torn down during an operation",
  async (operation) => {
    const { store, start, isPending } = createPendingStore(operation);
    const composed = createFormStore({ store });
    const cleanup = init(composed);
    const finishOnComposed = await start(composed);
    const finishOnStore = await start();
    cleanup();
    await finishOnStore();
    expect(isPending()).toBe(true);
    await finishOnComposed();
    expect(isPending()).toBe(false);
  },
);

// https://github.com/ariakit/ariakit/issues/7893
test.each(pendingOperations)(
  "$flag recovers when a state listener throws while it starts",
  async (operation) => {
    const store = createFormStore({ defaultValues: { name: "" } });
    let shouldThrow = true;
    // validate() resets errors and submit() marks fields as touched before
    // running any callback.
    const unsubscribe = subscribe(store, ["errors", "touched"], () => {
      if (!shouldThrow) return;
      shouldThrow = false;
      throw new Error("Listener error");
    });
    await expect(operation.run(store)).rejects.toThrow("Listener error");
    expect(store.getState()[operation.flag]).toBe(false);
    unsubscribe();
  },
);

// https://github.com/ariakit/ariakit/issues/7893
test.each(pendingOperations)(
  "$flag stays true across reset until every pending operation settles",
  async (operation) => {
    const { store, start, isPending } = createPendingStore(operation);
    const finishBeforeReset = await start();
    store.reset();
    expect(isPending()).toBe(true);
    const finishAfterReset = await start();
    await finishBeforeReset();
    expect(isPending()).toBe(true);
    await finishAfterReset();
    expect(isPending()).toBe(false);
    store.reset();
    expect(isPending()).toBe(false);
  },
);
