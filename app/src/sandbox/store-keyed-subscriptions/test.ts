import { useStoreState, useStoreStateObject } from "@ariakit/react-store";
import { createStore } from "@ariakit/store";
import { expect, expectTypeOf, test } from "vitest";
import { page } from "vitest/browser";

test("supports keyed selector types", () => {
  const store = createStore({
    a: "a",
    bar: "bar",
    foo: "foo",
    key: "key",
    otherKey: "otherKey",
  });
  const countStore = createStore({ kind: "count" as const, count: 0 });
  const labelStore = createStore({ kind: "label" as const, label: "" });

  const useCheckTypes = (
    optionalStore?: typeof store,
    unionStore: typeof countStore | typeof labelStore = countStore,
  ) => {
    expectTypeOf(useStoreState(store, "key")).toEqualTypeOf<string>();
    expectTypeOf(
      useStoreState(store, (state) => state.key),
    ).toEqualTypeOf<string>();
    expectTypeOf(
      useStoreState(store, ["key"], (state) => state.key),
    ).toEqualTypeOf<string>();

    const object = useStoreStateObject(store, {
      foo: "otherKey",
      bar: (state) => state.key,
    });
    expectTypeOf(object).toEqualTypeOf<{ foo: string; bar: string }>();

    const keyedObject = useStoreStateObject(store, ["key"], {
      foo: "otherKey",
      bar: (state) => state.key,
    });
    expectTypeOf(keyedObject).toEqualTypeOf<{ foo: string; bar: string }>();

    const multiKeyedObject = useStoreStateObject(store, ["foo", "bar"], {
      a: "a",
      foo: (state) => state.foo,
      bar: (state) => state.bar,
    });
    expectTypeOf(multiKeyedObject).toEqualTypeOf<{
      a: string;
      foo: string;
      bar: string;
    }>();

    const optionalKey = useStoreState(
      optionalStore,
      ["key"],
      (state) => state?.key,
    );
    expectTypeOf(optionalKey).toEqualTypeOf<string | undefined>();

    const optionalObject = useStoreStateObject(optionalStore, ["key"], {
      direct: "otherKey",
      derived: (state) => state?.key,
    });
    expectTypeOf(optionalObject).toEqualTypeOf<{
      direct: string | undefined;
      derived: string | undefined;
    }>();

    const unionValue = useStoreState(
      unionStore,
      ["kind", "count", "label"],
      (state) => (state.kind === "count" ? state.count : state.label),
    );
    expectTypeOf(unionValue).toEqualTypeOf<number | string>();

    // @ts-expect-error Selector reads an undeclared key.
    useStoreState(store, ["foo"], (state) => state.bar);
    // @ts-expect-error Key arrays require a third selector argument.
    useStoreState(store, ["foo"]);
    // @ts-expect-error The third argument must be a function.
    useStoreState(store, ["foo"], "foo");
    // @ts-expect-error The store and third argument have invalid types.
    useStoreState("store", ["foo"], "foo");
    // @ts-expect-error Object selector reads an undeclared key.
    useStoreStateObject(store, ["foo"], { bar: (state) => state.bar });
    useStoreStateObject(optionalStore, ["foo"], {
      // @ts-expect-error Optional object selector reads an undeclared key.
      bar: (state) => state?.bar,
    });
    // @ts-expect-error Key arrays require a third object argument.
    useStoreStateObject(store, ["foo"]);
    // @ts-expect-error The third argument must be an object.
    useStoreStateObject(store, ["foo"], (state) => state.foo);
  };

  expectTypeOf(useCheckTypes).toEqualTypeOf<
    (
      optionalStore?: typeof store,
      unionStore?: typeof countStore | typeof labelStore,
    ) => void
  >();
});

function getStatus(name: string) {
  return page.getByRole("status", { name });
}

// https://github.com/ariakit/ariakit/issues/7240
test("renders selectors with sparse JavaScript subscription keys", async () => {
  await expect
    .element(getStatus("Sparse selector values"))
    .toHaveTextContent("0:0");
});

test("runs selectors only for subscribed keys", async () => {
  // The fixture only publishes its selector counts after the first effect.
  await expect
    .element(getStatus("useStoreState calls"))
    .not.toHaveTextContent("0");
  const stateCalls = getStatus("useStoreState calls").element().textContent;
  const objectCalls = getStatus("useStoreStateObject calls").element()
    .textContent;
  const unkeyedCalls = getStatus("Unkeyed selector calls").element()
    .textContent;
  const emptyCalls = getStatus("Empty selector calls").element().textContent;
  const emptyObjectCalls = getStatus("Empty object selector calls").element()
    .textContent;

  await expect.element(getStatus("Optional value")).toHaveTextContent("none");
  await expect
    .element(getStatus("Optional object direct bar"))
    .toHaveTextContent("none");
  await expect
    .element(getStatus("Optional object derived foo"))
    .toHaveTextContent("none");

  await page.getByRole("button", { name: "Update bar" }).click();

  expect(getStatus("useStoreState calls").element().textContent).toBe(
    stateCalls,
  );
  expect(getStatus("useStoreStateObject calls").element().textContent).toBe(
    objectCalls,
  );
  expect(getStatus("Empty selector calls").element().textContent).toBe(
    emptyCalls,
  );
  expect(getStatus("Empty object selector calls").element().textContent).toBe(
    emptyObjectCalls,
  );
  expect(getStatus("Unkeyed selector calls").element().textContent).not.toBe(
    unkeyedCalls,
  );
  await expect.element(getStatus("Direct bar")).toHaveTextContent("1");
  await expect.element(getStatus("Mixed direct bar")).toHaveTextContent("1");
  await expect.element(getStatus("Mixed doubled foo")).toHaveTextContent("0");
  await expect.element(getStatus("Runtime bar")).toHaveTextContent("0");
  await expect.element(getStatus("Object runtime bar")).toHaveTextContent("0");

  await page.getByRole("button", { name: "Update foo" }).click();

  expect(getStatus("useStoreState calls").element().textContent).not.toBe(
    stateCalls,
  );
  expect(getStatus("useStoreStateObject calls").element().textContent).not.toBe(
    objectCalls,
  );
  expect(getStatus("Empty selector calls").element().textContent).toBe(
    emptyCalls,
  );
  expect(getStatus("Empty object selector calls").element().textContent).toBe(
    emptyObjectCalls,
  );
  await expect.element(getStatus("Selector value")).toHaveTextContent("1");
  await expect
    .element(getStatus("Object selector value"))
    .toHaveTextContent("1");
  await expect.element(getStatus("Direct foo")).toHaveTextContent("1");
  await expect.element(getStatus("Mixed doubled foo")).toHaveTextContent("2");
  await expect.element(getStatus("Runtime bar")).toHaveTextContent("1");
  await expect.element(getStatus("Object runtime bar")).toHaveTextContent("1");

  await page.getByRole("button", { name: "Use optional store" }).click();
  await expect.element(getStatus("Optional value")).toHaveTextContent("1");
  await expect
    .element(getStatus("Optional object direct bar"))
    .toHaveTextContent("1");
  await expect
    .element(getStatus("Optional object derived foo"))
    .toHaveTextContent("1");

  await page.getByRole("button", { name: "Update bar" }).click();
  await expect.element(getStatus("Optional value")).toHaveTextContent("1");
  await expect
    .element(getStatus("Optional object direct bar"))
    .toHaveTextContent("2");
  await expect
    .element(getStatus("Optional object derived foo"))
    .toHaveTextContent("1");

  await page.getByRole("button", { name: "Update foo" }).click();
  await expect.element(getStatus("Optional value")).toHaveTextContent("2");
  await expect
    .element(getStatus("Optional object direct bar"))
    .toHaveTextContent("2");
  await expect
    .element(getStatus("Optional object derived foo"))
    .toHaveTextContent("2");

  await page.getByRole("button", { name: "Clear optional store" }).click();
  await expect.element(getStatus("Optional value")).toHaveTextContent("none");
  await expect
    .element(getStatus("Optional object direct bar"))
    .toHaveTextContent("none");
  await expect
    .element(getStatus("Optional object derived foo"))
    .toHaveTextContent("none");
});

test("updates dynamic selector dependencies", async () => {
  const selectorValue = getStatus("Dynamic selector value");
  const objectValue = getStatus("Dynamic object selector value");

  await expect.element(selectorValue).toHaveTextContent("foo:0");
  await expect.element(objectValue).toHaveTextContent("foo:0");

  await page.getByRole("button", { name: "Update bar" }).click();

  await expect.element(selectorValue).toHaveTextContent("foo:0");
  await expect.element(objectValue).toHaveTextContent("foo:0");

  await page.getByRole("button", { name: "Subscribe to bar" }).click();

  await expect.element(selectorValue).toHaveTextContent("bar:1");
  await expect.element(objectValue).toHaveTextContent("bar:1");

  await page.getByRole("button", { name: "Update foo" }).click();

  await expect.element(selectorValue).toHaveTextContent("bar:1");
  await expect.element(objectValue).toHaveTextContent("bar:1");

  await page.getByRole("button", { name: "Update bar" }).click();

  await expect.element(selectorValue).toHaveTextContent("bar:2");
  await expect.element(objectValue).toHaveTextContent("bar:2");
});

test("attaches and detaches conditional selector dependencies", async () => {
  const selectorValue = getStatus("Conditional selector value");
  const calls = getStatus("Conditional selector calls");
  await expect.element(calls).not.toHaveTextContent("0");
  const pausedCalls = calls.element().textContent;

  await expect.element(selectorValue).toHaveTextContent("paused");

  await page.getByRole("button", { name: "Update foo" }).click();

  await expect.element(selectorValue).toHaveTextContent("paused");
  expect(calls.element().textContent).toBe(pausedCalls);

  await page
    .getByRole("button", { name: "Enable conditional selector" })
    .click();

  await expect.element(selectorValue).toHaveTextContent("1");

  await page.getByRole("button", { name: "Update foo" }).click();

  await expect.element(selectorValue).toHaveTextContent("2");
  expect(calls.element().textContent).not.toBe(pausedCalls);

  await page
    .getByRole("button", { name: "Pause conditional selector" })
    .click();

  await expect.element(selectorValue).toHaveTextContent("paused");

  await page.getByRole("button", { name: "Update bar" }).click();

  await expect.element(selectorValue).toHaveTextContent("paused");
  const detachedCalls = calls.element().textContent;

  await page.getByRole("button", { name: "Update foo" }).click();

  await expect.element(selectorValue).toHaveTextContent("paused");
  expect(calls.element().textContent).toBe(detachedCalls);
});

test("updates the store props setter subscription", async () => {
  const firstValue = getStatus("First setter value");
  const secondValue = getStatus("Second setter value");
  const nanSetterCalls = getStatus("NaN setter calls");
  const activeSubscriptions = getStatus("Active setter subscriptions");

  await expect.element(firstValue).toHaveTextContent("none");
  await expect.element(secondValue).toHaveTextContent("none");
  await expect.element(nanSetterCalls).toHaveTextContent("0");
  await expect.element(activeSubscriptions).toHaveTextContent("0");

  await page.getByRole("button", { name: "Enable NaN setter" }).click();
  await expect.element(nanSetterCalls).toHaveTextContent("0");

  await page.getByRole("button", { name: "Update NaN value" }).click();
  await expect.element(nanSetterCalls).toHaveTextContent("1");

  await page.getByRole("button", { name: "Control NaN value" }).click();
  await expect.element(nanSetterCalls).toHaveTextContent("1");

  await page.getByRole("button", { name: "Update foo" }).click();
  await expect.element(firstValue).toHaveTextContent("none");
  await expect.element(secondValue).toHaveTextContent("none");

  await page.getByRole("button", { name: "Use first setter" }).click();
  await expect.element(activeSubscriptions).toHaveTextContent("1");
  await expect.element(firstValue).toHaveTextContent("none");
  await page.getByRole("button", { name: "Update foo" }).click();
  await expect.element(firstValue).toHaveTextContent("2");
  await expect.element(secondValue).toHaveTextContent("none");

  await page.getByRole("button", { name: "Use second setter" }).click();
  await expect.element(activeSubscriptions).toHaveTextContent("1");
  await expect.element(secondValue).toHaveTextContent("none");
  await page.getByRole("button", { name: "Update foo" }).click();
  await expect.element(firstValue).toHaveTextContent("2");
  await expect.element(secondValue).toHaveTextContent("3");

  await page.getByRole("button", { name: "Clear setter" }).click();
  await expect.element(activeSubscriptions).toHaveTextContent("0");
  await page.getByRole("button", { name: "Update foo" }).click();
  await expect.element(firstValue).toHaveTextContent("2");
  await expect.element(secondValue).toHaveTextContent("3");

  await page.getByRole("button", { name: "Use first setter" }).click();
  await expect.element(activeSubscriptions).toHaveTextContent("1");
  await expect.element(firstValue).toHaveTextContent("2");
  await page.getByRole("button", { name: "Update foo" }).click();
  await expect.element(firstValue).toHaveTextContent("5");
  await expect.element(secondValue).toHaveTextContent("3");
});

// https://github.com/ariakit/ariakit/issues/7956
test("keeps previously returned object results unchanged", async () => {
  const lastSaved = getStatus("Last saved name");
  const saveCalls = getStatus("Save calls");

  await expect.element(lastSaved).toHaveTextContent("Rosa:Rosa");
  await expect.element(saveCalls).toHaveTextContent("0");

  await page.getByRole("button", { name: "Use name Hugo" }).click();
  await expect.element(lastSaved).toHaveTextContent("Hugo:Hugo");
  await expect.element(saveCalls).toHaveTextContent("1");

  await page.getByRole("button", { name: "Use name Rosa" }).click();
  await expect.element(lastSaved).toHaveTextContent("Rosa:Rosa");
  await expect.element(saveCalls).toHaveTextContent("2");
});

// https://github.com/ariakit/ariakit/issues/7958
test("returns only fields selected by the current object", async () => {
  const fields = getStatus("Order fields");

  await expect
    .element(fields)
    .toHaveTextContent(
      "contactEmail=rosa@example.test, shippingAddress=10 Main Street, deliveryNote=none",
    );

  await page.getByRole("button", { name: "Use pickup" }).click();
  await expect
    .element(fields)
    .toHaveTextContent("contactEmail=rosa@example.test");

  await page.getByRole("button", { name: "Use alternate contact" }).click();
  await expect
    .element(fields)
    .toHaveTextContent("contactEmail=hugo@example.test");

  await page.getByRole("button", { name: "Use delivery" }).click();
  await expect
    .element(fields)
    .toHaveTextContent(
      "contactEmail=hugo@example.test, shippingAddress=10 Main Street, deliveryNote=none",
    );
});
