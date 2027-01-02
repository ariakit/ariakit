import { useEvent, useSafeLayoutEffect } from "@ariakit/react-utils";
import type { Store } from "@ariakit/store";

interface OpenProps {
  open?: boolean;
}

type AnyStore = Pick<Store, "getState">;

// Keyed by getState because React stores are copies of the core store that
// share its functions.
const openPropGetters = new WeakMap<
  AnyStore["getState"],
  () => boolean | undefined
>();

/**
 * Makes the controlled `open` prop of the store available to `getOpenProp`.
 */
export function useOpenProp(store: AnyStore, props: OpenProps) {
  // The handler sees the props that React is committing already in the layout
  // effects of the children, which run before the ones of the provider.
  const getProp = useEvent(() => props.open);
  const { getState } = store;
  useSafeLayoutEffect(() => {
    openPropGetters.set(getState, getProp);
  }, [getState, getProp]);
}

/**
 * Returns the committed `open` prop that controls the store, or `undefined` if
 * the store isn't controlled. The `open` state can differ from it for a moment
 * when the app refuses or delays a change.
 * @see https://github.com/ariakit/ariakit/issues/5695
 */
export function getOpenProp(store: AnyStore) {
  return openPropGetters.get(store.getState)?.();
}
