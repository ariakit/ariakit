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

interface PendingReply {
  reject: () => void;
  accept: () => void;
}

// Each validation waits for its own reply, so a test can settle overlapping
// validations in any order.
function createValidatedStore() {
  const store = createFormStore({ defaultValues: { email: "invalid" } });
  const replies: PendingReply[] = [];
  store.onValidate(async () => {
    const accepted = await new Promise<boolean>((resolve) => {
      replies.push({
        reject: () => resolve(false),
        accept: () => resolve(true),
      });
    });
    if (accepted) return;
    store.setError("email", "Invalid");
  });
  const getReply = (index: number) => {
    const reply = replies[index];
    if (!reply) {
      throw new Error("Missing pending reply");
    }
    return reply;
  };
  return { store, getReply };
}

// Lets a settled reply reach the store without reaching the next frame, where
// validate() and submit() read their result.
async function flushReply(store: FormStore) {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
  expect(store.getError("email")).toBe("Invalid");
}

function getSubmitCounts(store: FormStore) {
  const { submitSucceed, submitFailed } = store.getState();
  return { submitSucceed, submitFailed };
}

// https://github.com/ariakit/ariakit/issues/8900
test.each(["after", "before"] as const)(
  "submit keeps its rejection when a later validation settles %s it",
  async (order) => {
    const { store, getReply } = createValidatedStore();
    let submitted = false;
    store.onSubmit(() => {
      submitted = true;
    });
    const submission = store.submit();
    getReply(0).reject();
    await flushReply(store);
    const validation = store.validate();
    expect(store.getState().errors).toEqual({});
    if (order === "before") {
      getReply(1).accept();
      expect(await validation).toBe(true);
    }
    expect(await submission).toBe(false);
    if (order === "after") {
      getReply(1).reject();
      expect(await validation).toBe(false);
    }
    expect(submitted).toBe(false);
    expect(getSubmitCounts(store)).toEqual({
      submitSucceed: 0,
      submitFailed: 1,
    });
  },
);

// https://github.com/ariakit/ariakit/issues/8900
test.each(["the same", "a composed"] as const)(
  "submit keeps the rejection of a pending validator when %s store validates",
  async (target) => {
    const store = createFormStore({ defaultValues: { email: "invalid" } });
    const composed = createFormStore({ store });
    const cleanup = init(composed);
    const validatedStore = target === "the same" ? store : composed;
    let checks = 0;
    store.onValidate(async () => {
      checks += 1;
      if (checks > 1) return;
      await Promise.resolve();
      store.setError("email", "Invalid");
      // Keeps the submission pending while both validations below settle.
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const submission = store.submit();
    const firstValidation = validatedStore.validate();
    await flushReply(store);
    const secondValidation = validatedStore.validate();
    expect(store.getState().errors).toEqual({});
    expect(await secondValidation).toBe(true);
    await firstValidation;
    expect(await submission).toBe(false);
    expect(getSubmitCounts(store)).toEqual({
      submitSucceed: 0,
      submitFailed: 1,
    });
    cleanup();
  },
);

// https://github.com/ariakit/ariakit/issues/8900
test("submit keeps its rejection when another validation reports the same error", async () => {
  const { store, getReply } = createValidatedStore();
  const firstValidation = store.validate();
  const submission = store.submit();
  getReply(0).reject();
  expect(await firstValidation).toBe(false);
  const secondValidation = store.validate();
  getReply(1).accept();
  getReply(2).accept();
  expect(await submission).toBe(false);
  expect(await secondValidation).toBe(true);
});

// https://github.com/ariakit/ariakit/issues/8900
test.each(["finishes", "keeps waiting", "throws"] as const)(
  "submit keeps its rejection when an older validation unsets the error and %s",
  async (next) => {
    const store = createFormStore({ defaultValues: { email: "a@b.c" } });
    const replies: Array<() => void> = [];
    const waitForReply = () =>
      new Promise<void>((resolve) => replies.push(resolve));
    let submitted = false;
    store.onValidate(async ({ values }) => {
      await waitForReply();
      const valid = values.email.includes("@");
      store.setError("email", valid ? undefined : "Invalid");
      if (!valid) return;
      if (next === "keeps waiting") {
        await waitForReply();
      }
      if (next === "throws") {
        throw new Error("Check failed");
      }
    });
    store.onSubmit(() => {
      submitted = true;
    });
    const validation = store.validate().catch(() => "failed");
    store.setValue("email", "invalid");
    const submission = store.submit();
    replies[1]?.();
    await flushReply(store);
    replies[0]?.();
    expect(await submission).toBe(false);
    replies[2]?.();
    expect(await validation).toBe(next === "throws" ? "failed" : true);
    expect(submitted).toBe(false);
    expect(getSubmitCounts(store)).toEqual({
      submitSucceed: 0,
      submitFailed: 1,
    });
  },
);

// https://github.com/ariakit/ariakit/issues/8900
test("submit keeps its rejection when an older validation unsets the error right after it", async () => {
  const store = createFormStore({ defaultValues: { email: "a@b.c" } });
  const replies: Array<() => void> = [];
  store.onValidate(async ({ values }) => {
    await new Promise<void>((resolve) => replies.push(resolve));
    const valid = values.email.includes("@");
    store.setError("email", valid ? undefined : "Invalid");
  });
  let submitted = false;
  store.onSubmit(() => {
    submitted = true;
  });
  const validation = store.validate();
  store.setValue("email", "invalid");
  const submission = store.submit();
  replies[1]?.();
  // One microtask separates the replies, so the submission has to read its
  // error as soon as its last callback finishes.
  await Promise.resolve();
  replies[0]?.();
  expect(await submission).toBe(false);
  await validation;
  expect(submitted).toBe(false);
});

test.each(["starts", "is pending", "that cleared them starts again"] as const)(
  "submit ignores older errors that the app restores while another validation %s",
  async (state) => {
    const errors = { email: "Invalid" };
    const store = createFormStore({
      defaultValues: { email: "a@b.c" },
      defaultErrors: errors,
    });
    // Accepts every value, after the app has restored the errors.
    store.onValidate(() => Promise.resolve());
    let finishCheck: (() => void) | undefined;
    if (state === "is pending") {
      const cleanup = store.onValidate(
        () =>
          new Promise<void>((resolve) => {
            finishCheck = resolve;
          }),
      );
      store.setErrors({});
      void store.validate();
      cleanup();
      store.setErrors(errors);
    }
    if (state === "that cleared them starts again") {
      void store.validate();
    }
    const submission = store.submit();
    // A controlled `errors` prop stays in the store until the app renders.
    store.setErrors(errors);
    for (let i = 0; i < 10; i += 1) {
      await Promise.resolve();
    }
    if (state === "is pending") {
      store.setErrors({});
    } else {
      void store.validate();
    }
    expect(await submission).toBe(true);
    finishCheck?.();
  },
);

// https://github.com/ariakit/ariakit/issues/8900
test("submit keeps its rejection when a validator reuses an errors object", async () => {
  const errors = { email: "Invalid" };
  const store = createFormStore({ defaultValues: { email: "invalid" } });
  let rejects = true;
  store.onValidate(() => {
    if (!rejects) return;
    store.setErrors(errors);
  });
  expect(await store.validate()).toBe(false);
  // Clears the object once, before the submission starts.
  rejects = false;
  expect(await store.validate()).toBe(true);
  rejects = true;
  const submission = store.submit();
  rejects = false;
  const validation = store.validate();
  expect(await submission).toBe(false);
  expect(await validation).toBe(true);
});

test("submit succeeds when the app clears the errors of its only validation", async () => {
  const { store, getReply } = createValidatedStore();
  const submission = store.submit();
  getReply(0).reject();
  await flushReply(store);
  store.setErrors({});
  expect(await submission).toBe(true);
});

test("submit succeeds when a later validator clears the error of an earlier one", async () => {
  const store = createFormStore({ defaultValues: { email: "" } });
  store.onValidate(() => store.setError("email", "Required"));
  store.onValidate(() => store.setError("email", undefined));
  expect(await store.submit()).toBe(true);
});
