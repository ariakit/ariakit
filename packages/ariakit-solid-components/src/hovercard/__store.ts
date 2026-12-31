import { createStore } from "@ariakit/solid-store";
import { createStore as createState, subscribe, sync } from "@ariakit/store";
import type { Store } from "@ariakit/store";
import { chain, getKeys } from "@ariakit/utils";
import { createRenderEffect, isStatic, omit, untrack } from "solid-js";
import { createPopoverStore } from "../popover/popover-store.ts";
import type {
  HovercardStore,
  HovercardStoreProps,
  HovercardStoreState,
  HovercardStoreFunctions,
} from "./hovercard-store.ts";

// Popover already moves DOM registrations and hide handlers between dynamic
// links. Only the additional hover and tooltip keys need a separate binding.
export function createHoverStore<
  P extends HovercardStoreProps,
  S extends HovercardStoreState,
>(
  factory: (props: P) => Store<S> & HovercardStoreFunctions,
  props: P,
): Store<S> & HovercardStoreFunctions;
export function createHoverStore(
  factory: (props: HovercardStoreProps) => HovercardStore,
  props: HovercardStoreProps,
): HovercardStore {
  if (
    untrack(
      () =>
        isStatic(props, "store") &&
        isStatic(props, "popover") &&
        isStatic(props, "disclosure"),
    )
  ) {
    return createStore(factory, props);
  }

  const initial = untrack(() => factory(props).getState());
  // The outer store owns the change callbacks. Register them only once.
  const popover = createPopoverStore(omit(props, "setOpen", "setMounted"));
  const state = createStore(() => createState(initial, popover), props);
  const keys = getKeys(initial).filter((key) => !(key in popover.getState()));
  let first = true;

  createRenderEffect(
    () => ({
      parent: props.store,
      popover: props.popover,
      disclosure: props.disclosure,
    }),
    ({ parent }) => {
      const defaults = first
        ? initial
        : untrack(() => factory(props).getState());
      first = false;
      if (!parent?.getState().placement) {
        state.setState("placement", defaults.placement);
      }
      for (const key of keys) {
        state.setState(key, () => defaults[key]);
      }
      if (!parent) return;

      return chain(
        ...keys.map((key) => {
          if (!(key in parent.getState())) return;
          const read = sync(parent, [key], () => {
            const value = parent.getState()[key];
            state.setState(key, () => value ?? defaults[key]);
          });
          const write = subscribe(state, [key], () => {
            parent.setState(key, () => state.getState()[key]);
          });

          return chain(read, write);
        }),
      );
    },
  );

  return {
    ...popover,
    ...state,
    get disclosure() {
      return popover.disclosure;
    },
    get unstable_anchorPin() {
      return popover.unstable_anchorPin;
    },
    setAutoFocusOnShow: (value) => state.setState("autoFocusOnShow", value),
  };
}
