import { useEvent } from "@ariakit/react-utils";
import { getKeys } from "@ariakit/utils";
import type { AnyFunction } from "@ariakit/utils";
import { useState } from "react";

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
  const [events] = useState(() => {
    const events = { ...callbacks };
    for (const name of getKeys(callbacks)) {
      const event: AnyFunction = (...args) => call(name, args);
      events[name] = event as T[keyof T];
    }
    return events;
  });
  return events;
}
