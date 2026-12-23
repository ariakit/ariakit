/**
 * Helpers for creating and composing Ariakit React components.
 * @module System utilities
 */

import type { Store } from "@ariakit/store";
import type { AnyObject, EmptyObject } from "@ariakit/utils";
import { removeUndefinedValues } from "@ariakit/utils";
import * as React from "react";
import { useMergeRefs } from "./hooks.ts";
import { getRefProperty, mergeProps } from "./misc.ts";
import type { Hook, HTMLProps, Options, Props } from "./types.ts";

/**
 * The same as `React.forwardRef` but passes the `ref` as a prop and returns a
 * component with the same generic type.
 *
 * Props holding `undefined` are dropped, so passing one behaves the same as
 * omitting it and the component keeps the value it computes for itself.
 */
export function forwardRef<T extends React.FC<any>>(render: T) {
  const Role = React.forwardRef(
    // Component hooks routinely compute a value for a prop they don't
    // destructure, then spread the remaining props over it. An own key holding
    // `undefined` would win that spread and force the next hook's own default,
    // so drop it here and let a prop the caller never set behave as omitted.
    // @ts-ignore Incompatible with React 19 types. Ignore for now.
    (props, ref) => render(removeUndefinedValues({ ...props, ref })),
  );
  Role.displayName = render.displayName || render.name;
  return Role as unknown as T;
}

/**
 * The same as `React.memo` but returns a component with the same generic type.
 */
export function memo<T extends React.FC<any>>(
  Component: T,
  propsAreEqual?: (
    prevProps: Readonly<React.ComponentPropsWithoutRef<T>>,
    nextProps: Readonly<React.ComponentPropsWithoutRef<T>>,
  ) => boolean,
) {
  return React.memo(Component, propsAreEqual) as unknown as T;
}

/**
 * Key for a function that a component hook can add to its props. When
 * `createElement` knows the tag that it renders, it calls the function with the
 * tag and the current props, and adds the props that the function returns. A
 * hook can only see the tag after the element mounts, so this saves a render
 * for the props that depend on it.
 * @private
 */
export const tagNamePropsSymbol = Symbol("tagNameProps");

/**
 * Props of a component hook that uses `tagNamePropsSymbol`.
 * @private
 */
export interface TagNameProps {
  [tagNamePropsSymbol]?: (
    tagName: string,
    props: AnyObject,
  ) => AnyObject | undefined;
}

/**
 * Creates a React element that supports the `render` and `wrapElement` props.
 */
export function createElement(
  Type: React.ElementType,
  props: Props<React.ElementType, Options>,
) {
  const {
    wrapElement,
    render,
    [tagNamePropsSymbol]: getTagNameProps,
    ...rest
  } = props as typeof props & TagNameProps;
  const mergedRef = useMergeRefs(props.ref, getRefProperty(render));

  if (getTagNameProps) {
    const tagName = React.isValidElement(render)
      ? render.type
      : !render && Type;
    if (typeof tagName === "string") {
      Object.assign(rest, getTagNameProps(tagName, rest));
    }
  }

  let element: React.ReactElement;

  if (React.isValidElement<any>(render)) {
    const renderProps = {
      // @ts-ignore Incompatible with React 19 types. Ignore for now.
      ...render.props,
      ref: mergedRef,
    };
    element = React.cloneElement(render, mergeProps(rest, renderProps));
  } else if (render) {
    element = render(rest) as React.ReactElement;
  } else {
    element = <Type {...rest} />;
  }

  if (wrapElement) {
    return wrapElement(element);
  }

  return element;
}

/**
 * Creates a component hook that accepts props and returns props so they can be
 * passed to a React element.
 */
export function createHook<
  T extends React.ElementType,
  P extends AnyObject = EmptyObject,
>(useProps: (props: Props<T, P>) => HTMLProps<T, P>) {
  const useRole = (props: Props<T, P> = {} as Props<T, P>) => {
    return useProps(props);
  };
  useRole.displayName = useProps.name;
  return useRole as Hook<T, P>;
}

type StoreProvider<T extends Store> = React.ComponentType<{
  value: T | undefined;
  children?: React.ReactNode;
}>;

// The providers that each provider component from createStoreContext renders.
// They all receive the same value, so a component that extends several of these
// components renders the provider of each context only once.
const contextProviders = new WeakMap<
  StoreProvider<any>,
  readonly StoreProvider<any>[]
>();

function flattenProviders(providers: readonly StoreProvider<any>[]) {
  const flatProviders: StoreProvider<any>[] = [];
  const currentProviders = new Set<StoreProvider<any>>();
  for (const Provider of providers) {
    for (const FlatProvider of contextProviders.get(Provider) ?? [Provider]) {
      if (currentProviders.has(FlatProvider)) continue;
      if (contextProviders.has(FlatProvider)) {
        currentProviders.add(FlatProvider);
      } else {
        // A custom provider can read or replace the contexts around it.
        currentProviders.clear();
      }
      flatProviders.push(FlatProvider);
    }
  }
  return flatProviders;
}

function createContextProvider<T extends Store>(
  Provider: React.Provider<T | undefined>,
  providers: readonly StoreProvider<any>[],
) {
  contextProviders.set(Provider, [Provider]);
  const flatProviders = flattenProviders(providers);
  const ContextProvider = (
    props: React.ComponentPropsWithoutRef<typeof Provider>,
  ) => {
    return flatProviders.reduceRight(
      (children, Provider) => <Provider {...props}>{children}</Provider>,
      <Provider {...props} />,
    );
  };
  contextProviders.set(ContextProvider, [...flatProviders, Provider]);
  return ContextProvider;
}

/**
 * Creates an Ariakit store context with hooks and provider components.
 */
export function createStoreContext<T extends Store>(
  providers: StoreProvider<T>[] = [],
  scopedProviders: StoreProvider<T>[] = [],
) {
  const context = React.createContext<T | undefined>(undefined);
  const scopedContext = React.createContext<T | undefined>(undefined);

  const useContext = () => React.useContext(context);

  const useScopedContext = (onlyScoped = false) => {
    const scoped = React.useContext(scopedContext);
    const store = useContext();
    if (onlyScoped) return scoped;
    return scoped || store;
  };

  const useProviderContext = () => {
    const scoped = React.useContext(scopedContext);
    const store = useContext();
    if (scoped && scoped === store) return;
    return store;
  };

  const ContextProvider = createContextProvider(context.Provider, providers);

  const ScopedContextProvider = createContextProvider(scopedContext.Provider, [
    ContextProvider,
    ...scopedProviders,
  ]);

  return {
    context,
    scopedContext,
    useContext,
    useScopedContext,
    useProviderContext,
    ContextProvider,
    ScopedContextProvider,
  };
}
