import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { useComposite } from "../composite/composite.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import {
  ToolbarScopedContextProvider,
  useToolbarProviderContext,
} from "./toolbar-context.tsx";
import { createToolbarStore } from "./toolbar-store.ts";
import type { ToolbarStore, ToolbarStoreProps } from "./toolbar-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props for a toolbar with composite keyboard navigation. */
export function useToolbar<T extends ValidComponent = TagName>(
  props?: ToolbarProps<T>,
): Props<T>;
export function useToolbar(props: ToolbarProps = {}) {
  const context = useToolbarProviderContext();
  const parent = createMemo(() => props.store ?? context);
  const store = createMemo(() =>
    createToolbarStore({
      store: parent(),
      get orientation() {
        return props.orientation;
      },
      get virtualFocus() {
        return props.virtualFocus;
      },
      get focusLoop() {
        return props.focusLoop;
      },
      get rtl() {
        return props.rtl;
      },
    }),
  );

  const orientation = useStoreState(store, "orientation");

  const wrapInstance: WrapInstance = (render) => (
    <ToolbarScopedContextProvider value={store()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </ToolbarScopedContextProvider>
  );

  const rest = omit(
    props,
    "store",
    "orientation",
    "virtualFocus",
    "focusLoop",
    "rtl",
  );

  return useComposite<TagName>(
    merge(rest, {
      get store() {
        return store();
      },
      get role() {
        return props.role ?? "toolbar";
      },
      get "aria-orientation"() {
        const value = orientation();
        return (
          props["aria-orientation"] ?? (value === "both" ? undefined : value)
        );
      },
      wrapInstance,
    }),
  );
}

/**
 * Renders a toolbar with its own store or one shared with a ToolbarProvider.
 */
export function Toolbar<T extends ValidComponent = TagName>(
  props: ToolbarProps<T>,
) {
  return createInstance(TagName, useToolbar(props as ToolbarProps));
}

export interface ToolbarOptions<T extends ValidComponent = TagName>
  extends
    CompositeOptions<T>,
    Pick<
      ToolbarStoreProps,
      "focusLoop" | "orientation" | "rtl" | "virtualFocus"
    > {
  store?: ToolbarStore;
}

export type ToolbarProps<T extends ValidComponent = TagName> = Props<
  T,
  ToolbarOptions<T>
>;
