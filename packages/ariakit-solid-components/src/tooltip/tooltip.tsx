import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { sync } from "@ariakit/store";
import {
  contains,
  invariant,
  isFalsyBooleanCallback,
  isNode,
} from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { createMemo, createRenderEffect, merge, Show } from "solid-js";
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

const TagName = "div";
type TagName = typeof TagName;

/**
 * Returns props for a tooltip that stays open while its anchor has keyboard
 * focus.
 */
export function useTooltip<T extends ValidComponent = TagName>(
  props?: TooltipProps<T>,
): Props<T>;
export function useTooltip(props: TooltipProps = {}) {
  const context = useTooltipProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Tooltip must receive a `store` prop or be wrapped in a TooltipProvider component.",
    );

    return store;
  });

  const wrapInstance: WrapInstance = (render) => (
    <TooltipScopedContextProvider value={store()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </TooltipScopedContextProvider>
  );

  const type = useStoreState(store, "type");
  const instant = useStoreState(globalStore, ["instantVersion"], () =>
    isInstant(store()),
  );

  // A replaced tooltip keeps its mark during the exit animation. A tooltip
  // dismissed normally should use its normal exit transition.
  createRenderEffect(store, (store) =>
    sync(store, ["open", "mounted"], (state) => {
      if (state.open && globalStore.getState().activeStore) return;
      if (!state.open && state.mounted && hidingStores.has(store)) return;
      setInstant(store, false);
    }),
  );

  return useHovercard(
    merge(props, {
      get store() {
        return store();
      },
      get role() {
        return (
          props.role ??
          (type() === "description" ? ("tooltip" as const) : ("none" as const))
        );
      },
      get "data-instant"() {
        return props["data-instant"] ?? (instant() ? "true" : undefined);
      },
      get portal() {
        return props.portal ?? true;
      },
      get gutter() {
        return props.gutter ?? 8;
      },
      get preserveTabOrder() {
        return props.preserveTabOrder ?? false;
      },
      hideOnHoverOutside(event: MouseEvent) {
        if (isFalsyBooleanCallback(props.hideOnHoverOutside, event))
          return false;
        const anchor = store().getState().anchorElement;
        return !anchor?.hasAttribute("data-focus-visible");
      },
      hideOnInteractOutside(event: Event) {
        if (isFalsyBooleanCallback(props.hideOnInteractOutside, event))
          return false;

        const anchor = store().getState().anchorElement;

        return (
          !anchor || !isNode(event.target) || !contains(anchor, event.target)
        );
      },
      wrapInstance,
    }),
  );
}

const TooltipContent = createDialogComponent(
  (props: TooltipProps) => createInstance(TagName, useTooltip(props)),
  useTooltipProviderContext,
);

/** Renders a tooltip, deferring its portal until the content is needed. */
export function Tooltip<T extends ValidComponent = TagName>(
  props: TooltipProps<T>,
) {
  const options = props as TooltipProps;
  const context = useTooltipProviderContext();
  const visible = useStoreState(
    () => options.store ?? context,
    ["mounted", "type"],
    (state) =>
      !state ||
      state.mounted ||
      state.type === "label" ||
      options.id != null ||
      !!options.open ||
      !!options.alwaysVisible ||
      options.hidden === false,
  );

  // Once created, keep the subtree unless unmountOnHide requests otherwise.
  const render = createMemo<boolean>((previous) => previous || visible());

  return (
    <Show when={render()}>
      <TooltipContent {...options} />
    </Show>
  );
}

export interface TooltipOptions<
  T extends ValidComponent = TagName,
> extends HovercardOptions<T> {
  store?: TooltipStore;
  /** @default true */
  portal?: HovercardOptions<T>["portal"];
  /** @default false */
  preserveTabOrder?: HovercardOptions<T>["preserveTabOrder"];
  /** @default 8 */
  gutter?: HovercardOptions<T>["gutter"];
}

export type TooltipProps<T extends ValidComponent = TagName> = Props<
  T,
  TooltipOptions<T>
>;
