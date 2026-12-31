import { createMergedRef } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { isServer } from "@solidjs/web";
import { createRenderEffect, createSignal, onCleanup } from "solid-js";
import type { PopoverStore } from "./popover-store.ts";

/** Move the registered node with its store and release only our own ref. */
export function usePopoverRef(
  props: Props<"div">,
  store: () => PopoverStore | undefined,
  key: "anchorElement" | "arrowElement",
) {
  const [element, setElement] = createSignal<HTMLDivElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);

  createRenderEffect(
    () => ({ store: store(), node: element() }),
    ({ store, node }) => {
      if (!store) return;
      if (!node) return;

      const set =
        key === "anchorElement"
          ? store.setAnchorElement
          : store.setArrowElement;
      set(node);

      return () => {
        if (store.getState()[key] === node) {
          set(null);
        }
      };
    },
  );

  // A prop hook can outlive the component that spreads its result.
  const wrapInstance: WrapInstance = (render) => {
    if (!isServer) {
      onCleanup(() => setElement(undefined));
    }
    return props.wrapInstance ? props.wrapInstance(render) : render();
  };

  return {
    get ref() {
      return ref();
    },
    wrapInstance,
  };
}
