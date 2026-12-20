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

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699805
test.each(["before blur", "after blur", "in a controlled form"])(
  "keeps a rejection when unrelated values change %s",
  async (change) => {
    const store = createFormStore({
      defaultValues: { email: "invalid", name: "", tags: [] },
    });
    const first = Promise.withResolvers<void>();
    const second = Promise.withResolvers<void>();
    const sent: string[] = [];
    let checks = 0;
    store.onValidate(async () => {
      if (++checks === 1) {
        await first.promise;
        store.setErrors({ email: "Missing @" });
      } else {
        await second.promise;
        store.setErrors({});
      }
    });
    store.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = store.submit();
    if (change === "before blur") {
      store.setValue("name", "Ada");
    }
    const blur = store.validate();
    if (change === "after blur") {
      store.setValue("name", "Ada");
    } else if (change === "in a controlled form") {
      // A controlled form can recreate unrelated selections between replies.
      store.setValue("tags", []);
    }
    first.resolve();
    await Promise.resolve();
    expect(store.getError("email")).toBe("Missing @");
    if (change === "in a controlled form") {
      store.setValue("tags", []);
    } else {
      store.setValue("name", "");
    }
    second.resolve();
    const result = await submission;
    await blur;
    expect(sent).toEqual([]);
    expect(result).toBe(false);
    expect(store.getState()).toMatchObject({
      submitFailed: 1,
      submitSucceed: 0,
    });
  },
);

test.each(["new", "repeated", "delayed", "cached", "direct", "updater"])(
  "a second validator can reject the submission (%s)",
  async (kind) => {
    const store = createFormStore({
      defaultValues: { email: "invalid", name: "" },
    });
    const first = Promise.withResolvers<void>();
    const later = Promise.withResolvers<void>();
    const checked = Promise.withResolvers<void>();
    const sent: string[] = [];
    const errors = { email: "Missing @" };
    let checkingSubmit = false;
    let checks = 0;
    store.onValidate(() => {
      if (++checks === 1) {
        return first.promise;
      }
      if (kind !== "new" && checks === 2) return;
      return later.promise;
    });
    store.onValidate(async ({ values }) => {
      if (kind === "delayed" && checkingSubmit) {
        await Promise.resolve();
      }
      if (values.email.includes("@")) return;
      if (kind === "cached") {
        store.setErrors(errors);
      } else if (kind === "direct") {
        store.setState("errors", errors);
      } else if (kind === "updater") {
        store.setState("errors", () => errors);
      } else {
        store.setError("email", errors.email);
      }
      if (checkingSubmit) {
        checked.resolve();
      }
    });
    store.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = store.submit();
    store.setValue("name", "Ada");
    if (kind !== "new") {
      expect(await store.validate()).toBe(false);
    }
    const previous = store.getState().errors;
    checkingSubmit = true;
    first.resolve();
    await checked.promise;
    expect(store.getError("email")).toBe("Missing @");
    if (kind !== "new") {
      expect(store.getState().errors).toBe(previous);
    }
    store.setValue("name", "");
    const blur = store.validate();
    const result = await submission;
    later.resolve();
    await blur;

    expect(sent).toEqual([]);
    expect(result).toBe(false);
    expect(store.getState()).toMatchObject({
      submitFailed: 1,
      submitSucceed: 0,
    });
  },
);

test("a validator can reject the email it just normalized", async () => {
  const store = createFormStore({
    defaultValues: { email: "taken@example.com" },
  });
  const first = Promise.withResolvers<void>();
  const checked = Promise.withResolvers<void>();
  const sent: string[] = [];
  let checks = 0;
  store.onValidate(() => first.promise);
  store.onValidate(({ values }) => {
    if (++checks > 1) return;
    store.setValue("email", values.email.trim());
    if (store.getValue("email") === "taken@example.com") {
      store.setError("email", "Reserved");
    }
    checked.resolve();
  });
  store.onSubmit(({ values }) => {
    sent.push(values.email);
  });

  const submission = store.submit();
  store.setValue("email", "taken@example.com ");
  first.resolve();
  await checked.promise;
  expect(store.getError("email")).toBe("Reserved");
  const blur = store.validate();
  const result = await submission;
  expect(await blur).toBe(true);
  expect(sent).toEqual([]);
  expect(result).toBe(false);
  expect(store.getState()).toMatchObject({ submitFailed: 1, submitSucceed: 0 });
});

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4990594370
test.each(["valid", "rejected", "cleared"])(
  "a later validator rejects an edit while the original email is %s",
  async (original) => {
    const store = createFormStore({
      defaultValues: { email: "ada@example.com" },
    });
    const first = Promise.withResolvers<void>();
    const checked = Promise.withResolvers<void>();
    const blur = Promise.withResolvers<void>();
    const sent: string[] = [];
    let checks = 0;
    store.onValidate(() => {
      if (++checks > 1) {
        return blur.promise;
      }
      if (original !== "valid") {
        store.setError("email", "Unavailable");
      }
      if (original === "cleared") {
        store.setErrors({});
      }
      return first.promise;
    });
    store.onValidate(({ values }) => {
      if (!values.email.includes("@")) {
        store.setError("email", "Missing @");
      }
      checked.resolve();
    });
    store.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = store.submit();
    store.setValue("email", "invalid");
    first.resolve();
    await checked.promise;
    expect(store.getError("email")).toBe("Missing @");
    store.setValue("email", "ada@example.com");
    const retry = store.validate();
    const result = await submission;
    blur.resolve();
    expect(await retry).toBe(true);
    const accepted = original !== "rejected";
    expect(sent).toEqual(accepted ? ["ada@example.com"] : []);
    expect(result).toBe(accepted);
  },
);

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4989699806
test.each(["manually", "in a listener", "in a parent listener"])(
  "a temporary edit doesn't invalidate a submission when restored %s",
  async (restore) => {
    const parent = createFormStore({
      defaultValues: { email: "ada@example.com" },
    });
    const store =
      restore === "in a parent listener"
        ? createFormStore({ store: parent })
        : parent;
    const cleanup = init(store);
    let restored: Promise<boolean> | undefined;
    const restoreEmail = () => {
      store.setValue("email", "ada@example.com");
      restored = store.validate();
    };
    const unsubscribe = subscribe(parent, ["errors"], ({ errors }) => {
      if (restore !== "manually" && errors.email) {
        restoreEmail();
      }
    });
    const pending = Promise.withResolvers<void>();
    const sent: string[] = [];
    let checks = 0;
    store.onValidate(async ({ values }) => {
      if (++checks === 1) {
        await pending.promise;
      }
      if (!values.email.includes("@")) {
        store.setError("email", "Missing @");
      }
    });
    store.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = store.submit();
    store.setValue("email", "invalid");
    const invalid = store.validate();
    if (restore === "manually") {
      restoreEmail();
    }
    expect(await restored).toBe(true);
    expect(await invalid).toBe(false);
    pending.resolve();

    expect(await submission).toBe(true);
    expect(sent).toEqual(["ada@example.com"]);
    expect(store.getState()).toMatchObject({
      submitFailed: 0,
      submitSucceed: 1,
    });
    unsubscribe();
    cleanup();
  },
);

test("clearing the name error doesn't reject the restored email", async () => {
  const store = createFormStore({
    defaultValues: { email: "ada@example.com", name: "Ada" },
  });
  const available = Promise.withResolvers<void>();
  const checked = Promise.withResolvers<void>();
  const sent: string[] = [];
  store.onValidate(async ({ values }) => {
    if (values.email.includes("@")) {
      await available.promise;
    } else {
      store.setError("email", "Missing @");
    }
  });
  let checkingSubmit = false;
  store.onValidate(({ values }) => {
    store.setError("name", values.name ? null : "Required");
    if (checkingSubmit) {
      checked.resolve();
    }
  });
  store.onSubmit(({ values }) => {
    sent.push(values.email);
  });

  const submission = store.submit();
  store.setValue("email", "invalid");
  expect(await store.validate()).toBe(false);
  checkingSubmit = true;
  available.resolve();
  await checked.promise;
  expect(store.getError("email")).toBe("Missing @");
  store.setValue("email", "ada@example.com");
  const restored = store.validate();

  expect(await restored).toBe(true);
  expect(await submission).toBe(true);
  expect(sent).toEqual(["ada@example.com"]);
});

test("restoring a nested selection lets the original submission finish", async () => {
  const store = createFormStore({
    defaultValues: { user: { tags: ["A"] } },
  });
  const pending = Promise.withResolvers<void>();
  const sent: string[][] = [];
  store.onValidate(async ({ values }) => {
    if (values.user.tags.length) {
      await pending.promise;
    } else {
      store.setError("user.tags", "Pick a tag");
    }
  });
  store.onSubmit(({ values }) => {
    sent.push(values.user.tags);
  });

  const submission = store.submit();
  store.setValue("user.tags", []);
  const edit = store.validate();
  store.setValue("user.tags", ["A"]);
  const restored = store.validate();
  pending.resolve();

  expect(await edit).toBe(false);
  expect(await restored).toBe(true);
  expect(await submission).toBe(true);
  expect(sent).toEqual([["A"]]);
});

test.each(["setError", "setErrors", "setState"])(
  "a validator can repeat a cached rejection with %s after restoring invalid input",
  async (method) => {
    const store = createFormStore({ defaultValues: { email: "invalid" } });
    const pending = Promise.withResolvers<void>();
    const reported = Promise.withResolvers<void>();
    const errors = { email: "Missing @" };
    const sent: string[] = [];
    let checks = 0;
    const stop = store.onValidate(async ({ values }) => {
      const check = ++checks;
      if (check === 1) {
        await pending.promise;
      }
      if (values.email !== store.getValue("email")) return;
      if (method === "setError") {
        store.setError("email", errors.email);
      } else if (method === "setErrors") {
        store.setErrors(errors);
      } else {
        store.setState("errors", errors);
      }
      if (check === 1) {
        reported.resolve();
      }
    });
    store.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = store.submit();
    store.setValue("email", "another");
    await store.validate();
    store.setValue("email", "invalid");
    pending.resolve();
    await reported.promise;
    stop();
    await store.validate();
    expect(await submission).toBe(false);
    expect(sent).toEqual([]);
  },
);

test("a pending submission can't send a rejected edit during blur", async () => {
  const store = createFormStore({
    defaultValues: { email: "ada@example.com", name: "" },
  });
  const pending = Promise.withResolvers<void>();
  const sent: string[] = [];
  const unsubscribe = store.onValidate(() => pending.promise);
  store.onSubmit(({ values }) => {
    sent.push(values.email);
  });
  const submission = store.submit();
  unsubscribe();

  store.setValue("email", "invalid");
  const stop = store.onValidate(() => store.setError("email", "Missing @"));
  const edit = store.validate();
  stop();
  store.setValue("name", "Ada");
  const blur = store.validate();
  pending.resolve();

  expect(await submission).toBe(false);
  expect(sent).toEqual([]);
  await Promise.all([edit, blur]);
});

test("a corrected range can submit when the error was on the other field", async () => {
  const store = createFormStore({ defaultValues: { start: 5, end: 6 } });
  const pending = Promise.withResolvers<void>();
  const unsubscribe = store.onValidate(() => pending.promise);
  const submission = store.submit();
  unsubscribe();
  store.onValidate(({ values }) => {
    if (values.end < values.start) {
      store.setError("end", "End before start");
    }
  });

  store.setValue("start", 7);
  const invalid = store.validate();
  store.setValue("start", 5);
  await store.validate();
  expect(await invalid).toBe(false);
  pending.resolve();
  expect(await submission).toBe(true);
});

test("a copied checkbox selection keeps its rejection", async () => {
  const store = createFormStore({ defaultValues: { tags: [] as string[] } });
  const pending = Promise.withResolvers<void>();
  const unsubscribe = store.onValidate(async () => {
    await pending.promise;
    store.setError("tags", "Pick a tag");
  });
  const submission = store.submit();
  unsubscribe();
  store.setValues({ tags: [] });
  pending.resolve();
  await Promise.resolve();
  expect(store.getError("tags")).toBe("Pick a tag");
  await store.validate();
  expect(await submission).toBe(false);
});

test.each(["replace", "restore"])(
  "keeps a rejection when we %s the same nested field value",
  async (action) => {
    const store = createFormStore({
      defaultValues: { user: { email: "invalid" }, name: "" },
    });
    const reply = Promise.withResolvers<void>();
    const reported = Promise.withResolvers<void>();
    const sent: string[] = [];
    const unsubscribe = store.onValidate(async () => {
      await reply.promise;
      store.setError("user.email", "Missing @");
      reported.resolve();
    });
    store.onSubmit(({ values }) => {
      sent.push(values.user.email);
    });

    const submission = store.submit();
    unsubscribe();
    if (action === "replace") {
      store.setValues({ user: { email: "invalid" }, name: "Ada" });
    } else {
      store.setValue("user.email", "ada@example.com");
      store.setValue("user.email", "invalid");
    }
    reply.resolve();
    await reported.promise;
    await store.validate();
    expect(await submission).toBe(false);
    expect(sent).toEqual([]);
  },
);

test.each(["setErrors", "setState"])(
  "keeps a rejection when an error listener revalidates during %s",
  async (method) => {
    const store = createFormStore({ defaultValues: { email: "", phone: "" } });
    const first = Promise.withResolvers<void>();
    const later = Promise.withResolvers<void>();
    const sent: string[] = [];
    let retry: Promise<boolean> | undefined;
    const unsubscribe = subscribe(store, ["errors"], ({ errors }) => {
      if (errors.email && !retry) {
        retry = store.validate();
      }
    });
    let checks = 0;
    store.onValidate(() => {
      if (++checks === 1) {
        return first.promise;
      }
      if (checks === 2) return;
      return later.promise;
    });
    store.onValidate(({ values }) => {
      const errors =
        values.email || values.phone
          ? {}
          : { email: "Enter your email or phone" };
      if (method === "setErrors") {
        store.setErrors(errors);
      } else {
        store.setState("errors", errors);
      }
    });
    store.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = store.submit();
    store.setValue("phone", "123");
    expect(await store.validate()).toBe(true);
    store.setValue("phone", "");
    first.resolve();
    const result = await submission;
    later.resolve();
    expect(await retry).toBe(false);
    expect(sent).toEqual([]);
    expect(result).toBe(false);
    expect(store.getState()).toMatchObject({
      submitFailed: 1,
      submitSucceed: 0,
    });
    unsubscribe();
  },
);

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4990594363
test("overlapping checks can compare a copy of a cyclic value", async () => {
  function createUser() {
    const user: { name: string; self?: object } = { name: "Ada" };
    user.self = user;
    return user;
  }
  const store = createFormStore({ defaultValues: { user: createUser() } });
  const first = Promise.withResolvers<void>();
  let checks = 0;
  store.onValidate(async () => {
    if (++checks === 1) {
      await first.promise;
    } else if (checks === 2) {
      store.setError("user.name", "Unavailable");
    }
  });

  const initial = store.validate();
  store.setValue("user", createUser());
  const copy = store.validate();
  const retry = store.validate();
  first.resolve();
  expect(await Promise.all([initial, copy, retry])).toEqual([
    false,
    false,
    true,
  ]);
});

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4990594367
test.each(["attached", "detached"])(
  "a pending submission observes parent errors only while connected (%s)",
  async (connection) => {
    const parent = createFormStore({
      defaultValues: { email: "ada@example.com" },
    });
    const child = createFormStore({ store: parent });
    const cleanup = init(child);
    const first = Promise.withResolvers<void>();
    const sent: string[] = [];
    let checks = 0;
    parent.onValidate(async () => {
      if (++checks === 1) {
        await first.promise;
      } else if (checks === 2) {
        parent.setError("email", "Unavailable");
      }
    });
    child.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = child.submit();
    const detached = connection === "detached";
    if (detached) {
      cleanup();
    }
    expect(await parent.validate()).toBe(false);
    expect(await parent.validate()).toBe(true);
    first.resolve();
    expect(await submission).toBe(detached);
    expect(sent).toEqual(detached ? ["ada@example.com"] : []);
    if (!detached) {
      cleanup();
    }
  },
);

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748969
test.each([
  ["before", "sync"],
  ["before", "async"],
  ["after", "sync"],
  ["after", "async"],
  ["before", "reserved"],
  ["before", "repeated"],
  ["before", "cached"],
  ["before", "clear, repeated"],
  ["before", "clear, cached"],
  ["before", "clear, restored"],
])(
  "a child check started %s detaching preserves the parent's result (%s)",
  async (when, timing) => {
    const parent = createFormStore({
      defaultValues: { email: "invalid", name: "Ada" },
    });
    const child = createFormStore({ store: parent });
    const cleanup = init(child);
    const first = Promise.withResolvers<void>();
    const second = Promise.withResolvers<void>();
    const sent: string[] = [];
    const reserved = timing !== "sync" && timing !== "async";
    const email = reserved ? "taken@example.com" : "ada@example.com";
    const clear = timing.startsWith("clear");
    let rechecked = false;
    const unsubscribe = subscribe(parent, ["errors"], ({ errors }) => {
      // The parent may recheck the address after clearing a different field.
      if (clear && errors.name !== null) return;
      if (
        errors.email === "Unavailable" &&
        parent.getValue("email") === "taken@example.com"
      ) {
        if (rechecked) return;
        rechecked = true;
        if (timing.endsWith("restored")) {
          parent.setErrors({});
          parent.setErrors(errors);
        } else if (timing.endsWith("cached")) {
          parent.setErrors(errors);
        } else {
          parent.setError(
            "email",
            timing === "reserved" ? "Reserved" : "Unavailable",
          );
        }
      }
    });
    parent.onValidate(({ values }) =>
      values.email === "invalid" ? first.promise : second.promise,
    );
    parent.onValidate(async ({ values }) => {
      if (!values.email.includes("@")) {
        if (timing === "async") await Promise.resolve();
        child.setError("email", "Unavailable");
      }
    });
    parent.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const pending = when === "before" ? child.validate() : undefined;
    cleanup();
    parent.setValue("email", email);
    const submission = parent.submit();
    const check = pending ?? child.validate();
    first.resolve();
    expect(await check).toBe(false);
    if (clear) parent.setError("name", null);
    expect(parent.getError("email")).toBe(
      timing === "reserved" ? "Reserved" : "Unavailable",
    );
    const blur = parent.validate();
    second.resolve();
    expect(await blur).toBe(true);
    expect(await submission).toBe(!reserved);
    expect(sent).toEqual(reserved ? [] : [email]);
    unsubscribe();
  },
);

// https://github.com/ariakit/ariakit/pull/8914#discussion_r4990748969
test.each(["accepted", "new", "repeated", "cached"])(
  "a connected form can recheck a restored address in a listener (%s)",
  async (result) => {
    const accepted = result === "accepted";
    const email = accepted ? "ada@example.com" : "taken@example.com";
    const parent = createFormStore({ defaultValues: { email, name: "Ada" } });
    const child = createFormStore({ store: parent });
    const cleanup = init(child);
    const pending = Promise.withResolvers<void>();
    const sent: string[] = [];
    const stop = child.onValidate(() => pending.promise);
    child.onSubmit(({ values }) => {
      sent.push(values.email);
    });

    const submission = child.submit();
    stop();
    child.setValue("email", "retired@example.com");
    const stopEdit = child.onValidate(() => {
      child.setError("email", "Unavailable");
    });
    expect(await child.validate()).toBe(false);
    stopEdit();
    child.setValue("email", email);

    // Checking the name can trigger another check of the restored address.
    const unsubscribe = subscribe(child, ["errors"], ({ errors }) => {
      if (errors.name !== null || errors.email !== "Unavailable") return;
      if (accepted) return;
      if (result === "cached") {
        child.setErrors(errors);
      } else {
        child.setError("email", result === "new" ? "Reserved" : "Unavailable");
      }
    });
    child.setError("name", null);
    unsubscribe();
    const blur = child.validate();
    pending.resolve();
    expect(await blur).toBe(true);
    expect(await submission).toBe(accepted);
    expect(sent).toEqual(accepted ? [email] : []);
    cleanup();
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
