import { useSafeLayoutEffect } from "@ariakit/react-utils";
import { noop } from "@ariakit/utils";
import * as React from "react";
import { useRef } from "react";
import type { EffectCallback } from "react";

interface ReactWithSyncExternalStore {
  useSyncExternalStore?: <T>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot?: () => T,
  ) => T;
}

// See https://github.com/webpack/webpack/issues/14814
const _React: ReactWithSyncExternalStore = { ...React };
const useReactSyncExternalStore = _React.useSyncExternalStore;

function subscribeToNothing() {
  return noop;
}

function useReactHydrationEffect(effect: EffectCallback) {
  const isHydratingRef = useRef(false);
  // React only reads the server snapshot on the server and while it hydrates.
  // The snapshot never changes, so this doesn't add a render after hydration.
  useReactSyncExternalStore!(subscribeToNothing, noop, () => {
    isHydratingRef.current = true;
  });
  useSafeLayoutEffect(() => {
    if (!isHydratingRef.current) return;
    isHydratingRef.current = false;
    return effect();
    // oxlint-disable-next-line exhaustive-deps -- run once after hydration
  }, []);
}

/**
 * Runs a layout effect once after the component hydrates HTML from the server.
 * It doesn't run when the component mounts on the client. React 17 can't tell
 * that it hydrates, so the effect never runs there.
 */
export const useHydrationEffect = useReactSyncExternalStore
  ? useReactHydrationEffect
  : noop;
