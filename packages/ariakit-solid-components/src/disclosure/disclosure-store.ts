import * as Core from "@ariakit/components/disclosure/disclosure-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import {
  init,
  mergeStore,
  omit,
  subscribe,
  sync,
  throwOnConflictingProps,
} from "@ariakit/store";
import { chain, getKeys } from "@ariakit/utils";
import { createRenderEffect, isStatic, untrack } from "solid-js";

export type {
  DisclosureStore,
  DisclosureStoreFunctions,
  DisclosureStoreState,
} from "@ariakit/components/disclosure/disclosure-store";

export interface DisclosureStoreOptions extends Core.DisclosureStoreOptions {
  /** Called when the open state changes. */
  setOpen?: (open: boolean) => void;
  /** Called when the content mounts or finishes closing. */
  setMounted?: (mounted: boolean) => void;
}

export interface DisclosureStoreProps
  extends DisclosureStoreOptions, Core.DisclosureStoreProps {}

type Parent = NonNullable<DisclosureStoreProps["store"]> &
  Partial<Core.DisclosureStoreFunctions>;
type OnHideRequest = Core.DisclosureStore["unstable_onHideRequest"];

// Core captures the parent's hide registry at construction. Keep the local
// request function stable and move each registration to the current registry.
function bindHideRequests(
  store: Core.DisclosureStore,
  props: DisclosureStoreProps,
) {
  const local = store.unstable_onHideRequest;
  let register = local;
  const registrations = new Set<{
    handler: Parameters<OnHideRequest>[0];
    unregister: () => void;
  }>();
  store.unstable_onHideRequest = (handler) => {
    if (handler === store.unstable_requestHide) {
      return () => {};
    }

    const entry = { handler, unregister: register(handler) };
    registrations.add(entry);

    return () => {
      if (registrations.delete(entry)) {
        entry.unregister();
      }
    };
  };

  createRenderEffect(
    () => props.store,
    (parent: Parent | undefined) => {
      const { unstable_onHideRequest, unstable_requestHide } = parent ?? {};
      if (!unstable_onHideRequest) return;
      if (!unstable_requestHide) return;

      const move = (next: OnHideRequest) => {
        register = next;
        for (const entry of registrations) {
          entry.unregister();
          entry.unregister = register(entry.handler);
        }
      };

      move(unstable_onHideRequest);
      const unlink = local(unstable_requestHide);

      return () => {
        unlink();
        move(local);
      };
    },
  );

  createRenderEffect(
    () => props.disclosure,
    (linked) => {
      if (!linked) return;
      return store.unstable_onHideRequest(linked.unstable_requestHide);
    },
  );
}

function createLinkedStore(props: DisclosureStoreProps) {
  const store = createStore((initial: DisclosureStoreProps) => {
    const parent = initial.disclosure ?? initial.store;
    throwOnConflictingProps(initial, parent);
    const state = parent?.getState();

    const disclosure = Core.createDisclosureStore({
      open: initial.open ?? state?.open,
      animated: initial.animated ?? state?.animated,
      defaultOpen: initial.defaultOpen,
    });

    return {
      ...disclosure,
      get disclosure() {
        return props.disclosure;
      },
    };
  }, props);

  bindHideRequests(store, props);

  // The disclosure option shares visibility, but only a full store link shares
  // the trigger and panel. Move locally assigned elements with us.
  const link = (parent: NonNullable<DisclosureStoreProps["store"]>) => {
    const dispose = init(parent);
    const cleanups = getKeys(store.getState()).map((key) => {
      const element = key === "contentElement" || key === "disclosureElement";
      if (!(key in parent.getState())) return;

      let owned = element && !!store.getState()[key];
      if (owned) {
        parent.setState(key, store.getState()[key]);
      }

      const read = sync(parent, [key], (state) => {
        const value = state[key];
        if (value === undefined) return;
        if (value === store.getState()[key]) return;

        owned = false;
        store.setState(key, value);
      });

      const write = subscribe(store, [key], (state) => {
        if (state[key] === parent.getState()[key]) return;
        owned = element;
        parent.setState(key, state[key]);
      });

      return () => {
        write();
        read();
        if (!element) return;
        if (owned) {
          parent.setState(key, null);
        } else {
          store.setState(key, null);
        }
      };
    });

    return chain(...cleanups, dispose);
  };

  // Replace both links together so the new source can't write to an old one.
  createRenderEffect(
    () => ({ parent: props.store, disclosure: props.disclosure }),
    ({ parent, disclosure }) => {
      if (!parent && !disclosure) return;
      const visibility = omit(disclosure, [
        "contentElement",
        "disclosureElement",
      ]);

      // mergeStore copies the parent's getters. Only the two sources above
      // determine the link, not the parent's own disclosure prop.
      const source = untrack(() => mergeStore(parent, visibility));
      return link(source);
    },
  );

  return store;
}

/** Binds a disclosure store's controlled props to its Solid owner. */
export function createDisclosureStore(props: DisclosureStoreProps = {}) {
  const store = untrack(
    () => isStatic(props, "store") && isStatic(props, "disclosure"),
  )
    ? createStore(Core.createDisclosureStore, props)
    : createLinkedStore(props);

  return useDisclosureStoreProps(store, props);
}

export function useDisclosureStoreProps<T extends Core.DisclosureStore>(
  store: T,
  props: DisclosureStoreProps,
) {
  createStoreProps(store, props, "open", "setOpen");
  createStoreProps(store, props, "mounted", "setMounted");
  createStoreProps(store, props, "animated");
  return store;
}

export const useDisclosureStore = createDisclosureStore;
