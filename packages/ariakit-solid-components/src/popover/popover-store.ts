import * as Core from "@ariakit/components/popover/popover-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import {
  createStore as createState,
  init,
  subscribe,
  sync,
} from "@ariakit/store";
import { getKeys } from "@ariakit/utils";
import { createRenderEffect, isStatic, untrack } from "solid-js";
import type { DialogStoreOptions } from "../dialog/dialog-store.ts";
import { useDialogStoreProps } from "../dialog/dialog-store.ts";

export type {
  PopoverStore,
  PopoverStoreFunctions,
  PopoverStoreState,
} from "@ariakit/components/popover/popover-store";

export function usePopoverStoreProps<T extends Core.PopoverStore>(
  store: T,
  props: PopoverStoreProps,
) {
  createStoreProps(store, props, "placement");
  useDialogStoreProps(store, props);
  return store;
}

// Core captures the linked stores and their hide registries at construction.
// Keep subscribers attached to a stable state while changing those links.
function createLinkedStore(props: PopoverStoreProps): Core.PopoverStore {
  let current = untrack(() => Core.createPopoverStore(props));
  const state = createStore(createState, current.getState());
  const keys = getKeys(state.getState());
  type ElementKey = Extract<keyof Core.PopoverStoreState, `${string}Element`>;

  const local = new Map<ElementKey, HTMLElement>();
  const registrations = new Set<{
    handler: Parameters<Core.PopoverStore["unstable_onHideRequest"]>[0];
    remove: () => void;
  }>();

  const setElement = (
    key: ElementKey,
    value: Parameters<Core.PopoverStore["setAnchorElement"]>[0],
  ) => {
    if (key === "anchorElement") {
      current.setAnchorElement(value);
    } else {
      current.setState(key, value);
    }

    const node = current.getState()[key];
    if (
      node &&
      (key !== "anchorElement" || current.unstable_anchorPin.isActive())
    ) {
      local.set(key, node);
    } else {
      local.delete(key);
    }
  };

  let initial = true;

  createRenderEffect(
    () => ({
      store: props.store,
      popover: props.popover,
      disclosure: props.disclosure,
    }),
    (links) => {
      if (!initial) {
        current = untrack(() =>
          Core.createPopoverStore({ ...props, ...links }),
        );
        for (const entry of registrations) {
          entry.remove = current.unstable_onHideRequest(entry.handler);
        }
      }

      initial = false;
      const dispose = init(current);
      for (const [key, node] of local) {
        if (key === "anchorElement") {
          current.setAnchorElement(node);
        } else {
          current.setState(key, node);
        }
      }

      const read = sync(current, null, () => {
        for (const key of keys) {
          state.setState(key, current.getState()[key]);
        }
      });

      const write = subscribe(state, null, (next, prev) => {
        for (const key of keys) {
          if (next[key] === prev[key]) continue;
          if (next[key] === current.getState()[key]) continue;

          // A linked dialog writes its elements through the generic setter.
          if (key === "contentElement" || key === "disclosureElement") {
            setElement(key, next[key]);
          } else {
            current.setState(key, next[key]);
          }
        }
      });

      return () => {
        read();
        write();
        for (const entry of registrations) {
          entry.remove();
        }

        // A shared parent may already have replaced an element of ours.
        for (const [key, node] of local) {
          if (current.getState()[key] !== node) {
            local.delete(key);
          } else if (key === "anchorElement") {
            current.setAnchorElement(null);
          } else {
            current.setState(key, null);
          }
        }
        dispose();
      };
    },
  );

  const requestHide: Core.PopoverStore["unstable_requestHide"] = (hide) =>
    current.unstable_requestHide(hide);

  return {
    ...state,
    get disclosure() {
      return props.disclosure;
    },
    get unstable_anchorPin() {
      return current.unstable_anchorPin;
    },
    setOpen: (value) => current.setOpen(value),
    show: () => current.show(),
    hide: () => current.hide(),
    toggle: () => current.toggle(),
    render: () => current.render(),
    stopAnimation: () => current.stopAnimation(),
    setAnchorElement: (node) => setElement("anchorElement", node),
    setArrowElement: (node) => setElement("arrowElement", node),
    setContentElement: (node) => setElement("contentElement", node),
    setPopoverElement: (node) => setElement("popoverElement", node),
    setDisclosureElement: (node) => setElement("disclosureElement", node),
    unstable_requestHide: requestHide,
    unstable_onHideRequest: (handler) => {
      if (handler === requestHide) {
        return () => {};
      }

      const entry = {
        handler,
        remove: current.unstable_onHideRequest(handler),
      };
      registrations.add(entry);

      return () => {
        if (registrations.delete(entry)) {
          entry.remove();
        }
      };
    },
  };
}

/**
 * Creates a popover store and binds its controlled props to its Solid owner.
 */
export function createPopoverStore(props: PopoverStoreProps = {}) {
  const store = untrack(
    () =>
      isStatic(props, "store") &&
      isStatic(props, "popover") &&
      isStatic(props, "disclosure"),
  )
    ? createStore(Core.createPopoverStore, props)
    : createLinkedStore(props);

  return usePopoverStoreProps(store, props);
}

export const usePopoverStore = createPopoverStore;

export interface PopoverStoreOptions
  extends Core.PopoverStoreOptions, DialogStoreOptions {}

export interface PopoverStoreProps
  extends PopoverStoreOptions, Core.PopoverStoreProps {}
