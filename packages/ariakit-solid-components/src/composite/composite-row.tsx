import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { createUniqueId, merge, omit, useContext } from "solid-js";
import { PendingCompositeElementContext, isSameStore } from "./__item-state.ts";
import {
  CompositeRowContext,
  useCompositeScopedContext,
} from "./composite-context.tsx";
import type { CompositeStore } from "./composite-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useCompositeRow<T extends ValidComponent = TagName>(
  props?: CompositeRowProps<T>,
): Props<T>;
export function useCompositeRow(props: CompositeRowProps = {}) {
  const context = useCompositeScopedContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "CompositeRow must be wrapped in a Composite component.",
    );

    return store;
  };

  const defaultId = createUniqueId();
  const pending = useContext(PendingCompositeElementContext);

  // Recheck the pending element once items register, even if the composite
  // turned off before publishing its element.
  const hasCompositeElement = useStoreState(
    store,
    ["compositeElement", "renderedItems"],
    (state) =>
      !!state.compositeElement ||
      (!!pending?.pending && isSameStore(store(), pending.store)),
  );

  const value = {
    get id() {
      return props.id || defaultId;
    },
    get store() {
      return store();
    },
    get hasCompositeElement() {
      return hasCompositeElement();
    },
    get ariaSetSize() {
      const size = props["aria-setsize"];
      return size == null || size === false ? undefined : Number(size);
    },
    get ariaPosInSet() {
      const position = props["aria-posinset"];
      return position == null || position === false
        ? undefined
        : Number(position);
    },
  };

  const wrapInstance: WrapInstance = (render) => (
    <CompositeRowContext value={value}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </CompositeRowContext>
  );

  return merge(omit(props, "store", "aria-setsize", "aria-posinset"), {
    get id() {
      return value.id;
    },
    wrapInstance,
  });
}

/** Groups items into a row for two-dimensional keyboard navigation. */
export function CompositeRow<T extends ValidComponent = TagName>(
  props: CompositeRowProps<T>,
) {
  return createInstance(TagName, useCompositeRow(props as CompositeRowProps));
}

export interface CompositeRowOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: CompositeStore;
}

export type CompositeRowProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeRowOptions<T>
>;
