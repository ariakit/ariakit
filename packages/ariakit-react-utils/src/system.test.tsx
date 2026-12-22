import { createStore } from "@ariakit/store";
import type { Store } from "@ariakit/store";
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";
import { isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { createStoreContext } from "./system.tsx";

type ProviderProps = ComponentPropsWithoutRef<
  React.Provider<Store | undefined>
>;

// The child extends two contexts that extend the same base, as the menu context
// does with the composite and hovercard contexts.
test("provides the store to the contexts that a context extends", () => {
  const base = createStoreContext();
  const left = createStoreContext(
    [base.ContextProvider],
    [base.ScopedContextProvider],
  );
  const right = createStoreContext(
    [base.ContextProvider],
    [base.ScopedContextProvider],
  );
  const child = createStoreContext(
    [left.ContextProvider, right.ContextProvider],
    [left.ScopedContextProvider, right.ScopedContextProvider],
  );
  const contexts = { base, left, right, child };
  const store = createStore({});

  function Contexts() {
    const names = Object.entries(contexts).map(([name, context]) => {
      const hasStore = context.useContext() === store;
      const hasScopedStore = context.useScopedContext(true) === store;
      return `${name}:${hasStore}:${hasScopedStore}`;
    });
    return names.join(" ");
  }

  expect(
    renderToStaticMarkup(
      <child.ContextProvider value={store}>
        <Contexts />
      </child.ContextProvider>,
    ),
  ).toBe("base:true:false left:true:false right:true:false child:true:false");

  expect(
    renderToStaticMarkup(
      <child.ScopedContextProvider value={store}>
        <Contexts />
      </child.ScopedContextProvider>,
    ),
  ).toBe("base:true:true left:true:true right:true:true child:true:true");
});

// Collects the types of the elements that a provider component returns, which
// are nested in each other.
function getProviderTypes(element: ReactElement<{ children?: ReactNode }>) {
  const types = [element.type];
  let { children } = element.props;
  while (isValidElement<{ children?: ReactNode }>(children)) {
    types.push(children.type);
    children = children.props.children;
  }
  return types;
}

test("renders the provider of each context once", () => {
  const base = createStoreContext();
  const left = createStoreContext(
    [base.ContextProvider],
    [base.ScopedContextProvider],
  );
  const right = createStoreContext(
    [base.ContextProvider],
    [base.ScopedContextProvider],
  );
  const child = createStoreContext(
    [left.ContextProvider, right.ContextProvider],
    [left.ScopedContextProvider, right.ScopedContextProvider],
  );
  const types = getProviderTypes(
    child.ScopedContextProvider({ value: undefined, children: "Content" }),
  );
  const contexts = [base, left, right, child].flatMap((context) => [
    context.context.Provider,
    context.scopedContext.Provider,
  ]);
  expect(types).toHaveLength(contexts.length);
  expect(new Set(types)).toEqual(new Set(contexts));
});

// A custom provider can read or replace the contexts around it, so a repeated
// one and the providers after it can't be removed.
test("renders custom providers in place", () => {
  const base = createStoreContext();
  const store = createStore({});
  const customStore = createStore({});

  function CustomProvider({ children }: ProviderProps) {
    return (
      <base.ContextProvider value={customStore}>
        <div>{children}</div>
      </base.ContextProvider>
    );
  }

  function BaseStore() {
    const value = base.useContext();
    if (value === store) return "store";
    if (value === customStore) return "custom store";
    return "no store";
  }

  const context = createStoreContext(
    [base.ContextProvider, CustomProvider],
    [CustomProvider, base.ScopedContextProvider],
  );

  expect(
    renderToStaticMarkup(
      <context.ContextProvider value={store}>
        <BaseStore />
      </context.ContextProvider>,
    ),
  ).toBe("<div>custom store</div>");

  expect(
    renderToStaticMarkup(
      <context.ScopedContextProvider value={store}>
        <BaseStore />
      </context.ScopedContextProvider>,
    ),
  ).toBe("<div><div>store</div></div>");
});
