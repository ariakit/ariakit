import { useStoreState } from "@ariakit/react-store";
import {
  useId,
  useWrapElement,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Options, Props } from "@ariakit/react-utils";
import { invariant } from "@ariakit/utils";
import type { ElementType } from "react";
import { useContext, useMemo } from "react";
import { PendingCompositeElementContext, isSameStore } from "./__item-state.ts";
import {
  CompositeRowContext,
  useCompositeScopedContext,
} from "./composite-context.tsx";
import type { CompositeStore } from "./composite-store.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;

/**
 * Returns props to create a `CompositeRow` component. Wrapping `CompositeItem`
 * elements within rows will create a two-dimensional composite widget, such as
 * a grid.
 * @see https://ariakit.com/components/composite
 * @example
 * ```jsx
 * const store = useCompositeStore();
 * const props = useCompositeRow({ store });
 * <Composite store={store}>
 *   <Role {...props}>
 *     <CompositeItem>Item 1</CompositeItem>
 *     <CompositeItem>Item 2</CompositeItem>
 *     <CompositeItem>Item 3</CompositeItem>
 *   </Role>
 * </Composite>
 * ```
 */
export const useCompositeRow = createHook<TagName, CompositeRowOptions>(
  function useCompositeRow({
    store,
    "aria-setsize": ariaSetSize,
    "aria-posinset": ariaPosInSet,
    ...props
  }) {
    const context = useCompositeScopedContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "CompositeRow must be wrapped in a Composite component.",
    );

    const id = useId(props.id);

    const pendingElement = useContext(PendingCompositeElementContext);
    const hasCompositeElement = useStoreState(
      store,
      // The store never gets the element if the composite turns off while it
      // mounts, so read the pending element again when the items are ready.
      ["compositeElement", "renderedItems"],
      (state) => {
        if (state.compositeElement) return true;
        if (!pendingElement?.pending) return false;
        return isSameStore(store, pendingElement.store);
      },
    );

    const providerValue = useMemo(
      () => ({ id, store, hasCompositeElement, ariaSetSize, ariaPosInSet }),
      [id, store, hasCompositeElement, ariaSetSize, ariaPosInSet],
    );

    props = useWrapElement(
      props,
      (element) => (
        <CompositeRowContext.Provider value={providerValue}>
          {element}
        </CompositeRowContext.Provider>
      ),
      [providerValue],
    );

    props = { ...props, id };

    return props;
  },
);

/**
 * Renders a row element for composite items that allows two-dimensional arrow
 * key navigation.
 * [`CompositeItem`](https://ariakit.com/reference/composite-item) elements
 * wrapped within this component will automatically receive a
 * [`rowId`](https://ariakit.com/reference/composite-item#rowid) prop.
 * @see https://ariakit.com/components/composite
 * @example
 * ```jsx {3-12}
 * <CompositeProvider>
 *   <Composite>
 *     <CompositeRow>
 *       <CompositeItem>Item 1.1</CompositeItem>
 *       <CompositeItem>Item 1.2</CompositeItem>
 *       <CompositeItem>Item 1.3</CompositeItem>
 *     </CompositeRow>
 *     <CompositeRow>
 *       <CompositeItem>Item 2.1</CompositeItem>
 *       <CompositeItem>Item 2.2</CompositeItem>
 *       <CompositeItem>Item 2.3</CompositeItem>
 *     </CompositeRow>
 *   </Composite>
 * </CompositeProvider>
 * ```
 */
export const CompositeRow = forwardRef(function CompositeRow(
  props: CompositeRowProps,
) {
  const htmlProps = useCompositeRow(props);
  return createElement(TagName, htmlProps);
});

export interface CompositeRowOptions<
  _T extends ElementType = TagName,
> extends Options {
  /**
   * Object returned by the
   * [`useCompositeStore`](https://ariakit.com/reference/use-composite-store)
   * hook. If not provided, the closest
   * [`Composite`](https://ariakit.com/reference/composite) or
   * [`CompositeProvider`](https://ariakit.com/reference/composite-provider)
   * components' context will be used.
   */
  store?: CompositeStore;
}

export type CompositeRowProps<T extends ElementType = TagName> = Props<
  T,
  CompositeRowOptions<T>
>;
