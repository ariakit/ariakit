import type { AnyFunction } from "@ariakit/utils";

type FocusCallback = AnyFunction | undefined;
type FocusCallbackListener = (element: Element) => void;

const listeners = new Set<FocusCallbackListener>();
const internalCallbacks = new WeakMap<AnyFunction, FocusCallback>();

/**
 * Calls the listener right before a focusable element runs an `onFocus` or
 * `onFocusVisible` callback of the app. Returns a function that removes it.
 */
export function subscribeToFocusCallbacks(listener: FocusCallbackListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Tells the listeners that the element is about to run the callback, unless it
 * has no callback of the app.
 */
export function notifyFocusCallback(element: Element, callback: FocusCallback) {
  if (!listeners.size) return;
  while (callback && internalCallbacks.has(callback)) {
    callback = internalCallbacks.get(callback);
  }
  if (!callback) return;
  for (const listener of listeners) {
    listener(element);
  }
}

/**
 * Marks a callback as one that an Ariakit component adds around the callback
 * that it received, so only the latter can count as a callback of the app.
 */
export function setInternalFocusCallback(
  callback: AnyFunction,
  callbackProp: FocusCallback,
) {
  internalCallbacks.set(callback, callbackProp);
}
