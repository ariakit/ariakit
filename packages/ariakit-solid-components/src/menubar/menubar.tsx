import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { useComposite } from "../composite/composite.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import {
  MenubarScopedContextProvider,
  useMenubarProviderContext,
} from "./menubar-context.tsx";
import { createMenubarStore } from "./menubar-store.ts";
import type { MenubarStore, MenubarStoreProps } from "./menubar-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props for a menubar with composite keyboard navigation. */
export function useMenubar<T extends ValidComponent = TagName>(
  props?: MenubarProps<T>,
): Props<T>;
export function useMenubar(props: MenubarProps = {}) {
  const context = useMenubarProviderContext();
  const parent = createMemo(() => props.store ?? context);
  const store = createMemo(() =>
    createMenubarStore({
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
    <MenubarScopedContextProvider value={store()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </MenubarScopedContextProvider>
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
        return (
          props.role ?? (props.composite === false ? undefined : "menubar")
        );
      },
      get "aria-orientation"() {
        const value = orientation();

        return (
          props["aria-orientation"] ??
          (props.composite === false || value === "both" ? undefined : value)
        );
      },
      wrapInstance,
    }),
  );
}

/**
 * Renders a menubar with its own store or one shared with a MenubarProvider.
 */
export function Menubar<T extends ValidComponent = TagName>(
  props: MenubarProps<T>,
) {
  return createInstance(TagName, useMenubar(props as MenubarProps));
}

export interface MenubarOptions<T extends ValidComponent = TagName>
  extends
    CompositeOptions<T>,
    Pick<
      MenubarStoreProps,
      "focusLoop" | "orientation" | "rtl" | "virtualFocus"
    > {
  store?: MenubarStore;
}

export type MenubarProps<T extends ValidComponent = TagName> = Props<
  T,
  MenubarOptions<T>
>;
