import { useEvent } from "@ariakit/react-utils";
import { getKeys } from "@ariakit/utils";
import type { AnyFunction } from "@ariakit/utils";
import { useMemo } from "react";

/**
 * Calls `useEvent` once for all the callbacks of a component. Every React hook
 * and effect adds to the cost of each render, which is noticeable when a page
 * renders many focusable elements. The object must always have the same keys.
 */
export function useEvents<T extends Record<keyof T, AnyFunction>>(
  callbacks: T,
): T {
  const call = useEvent((name: keyof T, args: unknown[]) =>
    callbacks[name](...args),
  );
  // React Fast Refresh creates a new `call` function but keeps the state, so
  // events in useState would keep calling the callbacks from before the edit.
  return useMemo(() => {
    const events = { ...callbacks };
    for (const name of getKeys(callbacks)) {
      const event: AnyFunction = (...args) => call(name, args);
      events[name] = event as T[keyof T];
    }
    return events;
    // Only the keys of the callbacks matter here, and they never change.
    // oxlint-disable-next-line exhaustive-deps, react/memo-dependencies
  }, [call]);
}
