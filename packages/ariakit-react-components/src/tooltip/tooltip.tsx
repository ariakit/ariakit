import { useStoreState } from "@ariakit/react-store";
import {
  useWrapElement,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Props } from "@ariakit/react-utils";
import { sync } from "@ariakit/store";
import { contains, invariant, isFalsyBooleanCallback } from "@ariakit/utils";
import type { ElementType } from "react";
import { useEffect, useState } from "react";
import { createDialogComponent } from "../dialog/dialog.tsx";
import type { HovercardOptions } from "../hovercard/hovercard.tsx";
import { useHovercard } from "../hovercard/hovercard.tsx";
import {
  globalStore,
  hidingStores,
  isInstant,
  setInstant,
} from "./__global-store.ts";
import {
  TooltipScopedContextProvider,
  useTooltipProviderContext,
} from "./tooltip-context.tsx";
import type { TooltipStore } from "./tooltip-store.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;

/**
 * Returns props to create a `Tooltip` component.
 * @see https://ariakit.com/components/tooltip
 * @example
 * ```jsx
 * const store = useToolTipStore();
 * const props = useTooltip({ store });
 * <TooltipAnchor store={store}>Anchor</TooltipAnchor>
 * <Role {...props}>Tooltip</Role>
 * ```
 */
export const useTooltip = createHook<TagName, TooltipOptions>(
  function useTooltip({
    store,
    portal = true,
    gutter = 8,
    preserveTabOrder = false,
    hideOnHoverOutside = true,
    hideOnInteractOutside = true,
    ...props
  }) {
    const context = useTooltipProviderContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Tooltip must receive a `store` prop or be wrapped in a TooltipProvider component.",
    );

    props = useWrapElement(
      props,
      (element) => (
        <TooltipScopedContextProvider value={store}>
          {element}
        </TooltipScopedContextProvider>
      ),
      [store],
    );

    const role = useStoreState(store, ["type"], (state) =>
      state.type === "description" ? "tooltip" : "none",
    );

    // Marks the tooltip while it shows at once because of the skip window, or
    // while it hides because another tooltip replaces it.
    const instant = useStoreState(globalStore, ["instantVersion"], () =>
      store ? isInstant(store) : false,
    );

    // The tooltip, not its anchors, clears the mark, so this works even after
    // its anchors unmount. A tooltip that hides on its own, not because another
    // tooltip replaces it, runs its normal exit transition, so the mark goes
    // away in the same update that closes the tooltip. A replaced tooltip keeps
    // it until it finishes hiding. A tooltip that opens while no tooltip is
    // active has no mark either, even if it reopens during an exit transition
    // that another tooltip interrupted.
    useEffect(() => {
      return sync(store, ["open", "mounted"], (state) => {
        if (!store) return;
        if (state.open) {
          if (globalStore.getState().activeStore) return;
          setInstant(store, false);
          return;
        }
        if (state.mounted && hidingStores.has(store)) return;
        setInstant(store, false);
      });
    }, [store]);

    props = { role, "data-instant": instant || undefined, ...props };

    props = useHovercard({
      ...props,
      store,
      portal,
      gutter,
      preserveTabOrder,
      hideOnHoverOutside(event) {
        if (isFalsyBooleanCallback(hideOnHoverOutside, event)) return false;
        const anchorElement = store?.getState().anchorElement;
        if (!anchorElement) return true;
        // If the anchor element has the `data-focus-visible` attribute (added
        // by the `Focusable` component that is used by several components), we
        // don't hide the tooltip when the mouse leaves the anchor element. In
        // this case, the tooltip will be hidden only if the user presses the
        // Escape key or if the anchor element loses focus.
        if ("focusVisible" in anchorElement.dataset) return false;
        return true;
      },
      hideOnInteractOutside: (event) => {
        if (isFalsyBooleanCallback(hideOnInteractOutside, event)) return false;
        const anchorElement = store?.getState().anchorElement;
        if (!anchorElement) return true;
        // Prevent hiding the tooltip when the user interacts with the anchor
        // element. It's up to the developer to hide the tooltip when the user
        // clicks on the anchor element if that's the intended behavior.
        if (contains(anchorElement, event.target as Node)) return false;
        return true;
      },
    });

    return props;
  },
);

const TooltipContent = createDialogComponent(
  forwardRef(function TooltipContent(props: TooltipProps) {
    const htmlProps = useTooltip(props);
    return createElement(TagName, htmlProps);
  }),
  useTooltipProviderContext,
);

/**
 * Renders a tooltip element that visually describes a
 * [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor) when it
 * receives focus or is hovered.
 *
 * The tooltip is strictly for visual purposes. It's your responsibility to
 * ensure the anchor element has an accessible name. See [Tooltip anchors must
 * have accessible
 * names](https://ariakit.com/components/tooltip#tooltip-anchors-must-have-accessible-names)
 * @see https://ariakit.com/components/tooltip
 * @example
 * ```jsx {3}
 * <TooltipProvider>
 *   <TooltipAnchor>Anchor</TooltipAnchor>
 *   <Tooltip>Tooltip</Tooltip>
 * </TooltipProvider>
 * ```
 */
export const Tooltip = forwardRef(function Tooltip(props: TooltipProps) {
  const context = useTooltipProviderContext();
  const store = props.store || context;
  const [hasRendered, setHasRendered] = useState(false);
  // Most tooltips on a page never show, and each one renders a portal. So a
  // tooltip renders its content the first time it shows, and then keeps it, so
  // the next times are fast. It renders from the start when the content counts
  // before that: a label tooltip names its anchor, and an element can refer to
  // a tooltip with an id, such as with aria-describedby.
  const shouldRender = useStoreState(store, ["mounted", "type"], (state) => {
    if (hasRendered) return true;
    if (!state) return true;
    if (state.mounted) return true;
    if (state.type === "label") return true;
    if (props.id != null) return true;
    if (props.open) return true;
    if (props.alwaysVisible) return true;
    return props.hidden === false;
  });
  if (shouldRender && !hasRendered) {
    setHasRendered(true);
  }
  if (!shouldRender) return null;
  return <TooltipContent {...props} />;
});

export interface TooltipOptions<
  T extends ElementType = TagName,
> extends HovercardOptions<T> {
  /**
   * Object returned by the
   * [`useTooltipStore`](https://ariakit.com/reference/use-tooltip-store) hook.
   * If not provided, the closest
   * [`TooltipProvider`](https://ariakit.com/reference/tooltip-provider)
   * component's context will be used.
   */
  store?: TooltipStore;
  /**
   * @default true
   */
  portal?: HovercardOptions<T>["portal"];
  /** @default false */
  preserveTabOrder?: HovercardOptions<T>["preserveTabOrder"];
  /**
   * @default 8
   */
  gutter?: HovercardOptions<T>["gutter"];
}

export type TooltipProps<T extends ElementType = TagName> = Props<
  T,
  TooltipOptions<T>
>;
